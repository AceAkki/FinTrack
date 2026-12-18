import React, { useMemo, useRef, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { monthBalances, myAmount, owed, yearsIn } from '../calc';
import { BalanceStrip, MonthHeader } from '../components/balance';
import { useDeleteEntry } from '../undo';
import { parseQuery, passes, removeChip } from '../searchquery';
import { SwipeRow } from '../components/swipe';
import { kindStyle, label } from '../catstyle';
import { useNav } from '../nav';
import { useStore } from '../store';
import { DayHeader, TxRow } from '../txrow';
import { allTags, matchTags, tagsOf } from '../tags';
import type { Tx, TxType } from '../types';
import { animateLayout, Seg, Badge, Btn, CatBadge, Chip, confirm, Empty, FadeIn, Icon, IconBtn, Money, MonthBar, stagger, Screen, SearchInput, Select, Sheet, Sub, T, TYPE_COLOR, useShadow, useTheme, toast } from '../ui';

type Period = 'month' | 'year' | 'all';

export default function TransactionsScreen() {
  const s = useStore();
  const deleteEntry = useDeleteEntry();
  const nav = useNav();
  const { c, dark } = useTheme();
  const shadow = useShadow();
  const insets = useSafeAreaInsets();
  const now = new Date();
  const [period, setPeriod] = useState<Period>('month');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [type, setType] = useState<TxType | 'All'>('All');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [acct, setAcct] = useState('');
  const [onlyOwed, setOnlyOwed] = useState(false);
  const [tag, setTag] = useState('');
  const tagList = useMemo(() => allTags(s.tx), [s.tx]);
  const tagCount = useMemo(() => new Map(tagList.map((x) => [x.tag, x.count])), [tagList]);
  // the word being typed, when it starts with #: suggest matching tags
  const typingTag = /(?:^|\s)#([^\s#]*)$/.exec(q);
  const tagIdeas = !typingTag ? [] : typingTag[1] ? matchTags(tagList, typingTag[1], 6) : tagList.slice(0, 6).map((x) => x.tag);
  const pickTag = (g: string) => { setTag(g); setQ(q.replace(/(?:^|\s)#[^\s#]*$/, '').trim()); };
  const [filters, setFilters] = useState(false);
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);

  const list = useMemo(() => {
    // Typing in the search box looks at every date; amounts and dates in it ("over 5000", "4 may 2024") become filters.
    const parsed = parseQuery(q);
    const filters = parsed.chips.map((x) => x.filter);
    const ql = parsed.text.toLowerCase();
    const prefix = q.trim() !== '' || tag !== '' || period === 'all' ? '' : period === 'year' ? String(year) : year + '-' + String(month + 1).padStart(2, '0');
    const out: Tx[] = [];
    for (let i = s.tx.length - 1; i >= 0; i--) {
      const t = s.tx[i];
      if (prefix && !t.date.startsWith(prefix)) continue;
      if (type !== 'All' && s.tm.get(t.main) !== type) continue;
      if (cat && t.main !== cat) continue;
      const from = t.account || (s.tm.get(t.main) === 'Transfer' ? '' : s.defaultAccount);
      if (acct && from !== acct && t.toAccount !== acct) continue;
      if (filters.length && !passes(t, filters)) continue;
      if (ql && !(t.description + ' ' + t.main + ' ' + label(t.main) + ' ' + t.sub + ' ' + t.notes + ' ' + t.splitWith).toLowerCase().includes(ql)) continue;
      if (onlyOwed && Math.abs(owed(t, s.tm)) < 0.005) continue;
      if (tag && !(t.notes.includes('#') && tagsOf(t.notes).includes(tag))) continue;
      out.push(t);
    }
    out.sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
    return out;
  }, [s.tx, s.tm, s.defaultAccount, period, year, month, type, cat, acct, q, onlyOwed, tag]);

  // Month-end balances cover the whole month, so they are hidden while a search or filter narrows the list.
  const showBal = q.trim() === '' && type === 'All' && !cat && !acct && !onlyOwed && !tag;
  const balances = useMemo(() => monthBalances(s.tx, s.accounts, s.mains, years.includes(year) ? years : [...years, year]), [s.tx, s.accounts, s.mains, years, year]);
  const sections = useMemo(() => {
    const out: { title: string; data: Tx[]; monthKey?: string }[] = [];
    const seen = new Set<string>();
    for (const t of list) {
      const last = out[out.length - 1];
      if (last && last.title === t.date) { last.data.push(t); continue; }
      const mk = t.date.slice(0, 7);
      const first = showBal && period !== 'month' && !seen.has(mk);
      seen.add(mk);
      out.push({ title: t.date, data: [t], monthKey: first ? mk : undefined });
    }
    return out;
  }, [list, showBal, period]);

  const total = useMemo(() => {
    let e = 0, i = 0;
    for (const t of list) { const ty = s.tm.get(t.main); if (ty === 'Expense') e += myAmount(t); else if (ty === 'Income') i += t.amount; }
    return { e, i };
  }, [list, s.tm]);
  const activeFilters = (cat ? 1 : 0) + (acct ? 1 : 0) + (onlyOwed ? 1 : 0);

  const searchChips = useMemo(() => parseQuery(q).chips, [q]);
  const header = (
    <View style={{ paddingHorizontal: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <SearchInput value={q} onChangeText={setQ} placeholder="Search entries, notes, #tags" style={{ flex: 1 }} />
        <View style={{ marginLeft: 10 }}>
          <IconBtn icon="tune-variant" onPress={() => setFilters(true)} color={activeFilters ? c.onPrimary : c.text} bg={activeFilters ? c.primary : c.card} size={48} label="Filters" />
          {activeFilters > 0 && <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: c.red, alignItems: 'center', justifyContent: 'center' }}><T size={10.5} weight="800" color="#FFFFFF">{activeFilters}</T></View>}
        </View>
      </View>
      {tagIdeas.length > 0 && (
        <View style={{ backgroundColor: c.card, borderRadius: 16, marginTop: -4, marginBottom: 12, paddingVertical: 4, borderWidth: 1, borderColor: c.border }}>
          {tagIdeas.map((g) => (
            <Pressable key={g} onPress={() => pickTag(g)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? c.input : 'transparent' })}>
              <Icon name="pound" size={16} color={c.primary} />
              <T weight="700" size={14} style={{ flex: 1, marginLeft: 8 }}>{g}</T>
              <Sub>{tagCount.get(g)} {tagCount.get(g) === 1 ? 'entry' : 'entries'}</Sub>
            </Pressable>
          ))}
        </View>
      )}
      {period !== 'all' && !q.trim() && !tag && <MonthBar year={year} month={period === 'month' ? month : undefined} onYear={setYear} onMonth={period === 'month' ? setMonth : undefined} years={years} />}
      {showBal && period === 'month' && balances.get(year + '-' + String(month + 1).padStart(2, '0')) && <BalanceStrip key={year + '-' + month} row={balances.get(year + '-' + String(month + 1).padStart(2, '0'))!} />}
      <View style={{ flexDirection: 'row', marginBottom: 6 }}>
        <SumPill label="Spent (your share)" value={total.e} color={c.red} icon="arrow-top-right" />
        <View style={{ width: 10 }} />
        <SumPill label="Income" value={total.i} color={c.green} icon="arrow-bottom-left" />
      </View>
      <Seg options={['All', 'Expense', 'Income', 'Investment', 'Transfer'] as const} small style={{ marginTop: 10, marginBottom: 6 }}
        labels={{ Investment: 'Invest' }} value={type} onChange={setType}
        colors={{ Expense: TYPE_COLOR(c, 'Expense'), Income: TYPE_COLOR(c, 'Income'), Investment: TYPE_COLOR(c, 'Investment'), Transfer: TYPE_COLOR(c, 'Transfer') }} />
      {(cat !== '' || acct !== '' || onlyOwed || tag !== '') && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cat !== '' && <Chip icon="close" label={label(cat)} active onPress={() => setCat('')} />}
          {acct !== '' && <Chip icon="close" label={acct} active onPress={() => setAcct('')} />}
          {onlyOwed && <Chip icon="close" label="Owed to me" active color={c.amber} onPress={() => setOnlyOwed(false)} />}
          {tag !== '' && <Chip icon="close" label={'#' + tag} active onPress={() => setTag('')} />}
        </View>
      )}
      {searchChips.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
          {searchChips.map((x) => <Chip key={x.raw + x.label} icon="close" label={x.label} active onPress={() => setQ(removeChip(q, x))} />)}
        </View>
      )}
      <Sub style={{ marginTop: 2 }}>{list.length} {list.length === 1 ? 'entry' : 'entries'}{q.trim() || tag ? ' · all dates' + (tag ? ' tagged #' + tag : '') : ' · swipe or long-press an entry to delete it'}</Sub>
    </View>
  );

  // Rows cascade in only when the screen is first shown. Rows drawn later while scrolling appear at once,
  // so they never pop in late under the finger.
  // Changing month or filters swaps the rows straight away.
  const shownAt = useRef(Date.now());
  return (
    <Screen scroll={false} title="Entries">
      <View style={{ paddingHorizontal: 18, flexDirection: 'row', marginBottom: 12 }}>
        <Seg<Period> options={['month', 'year', 'all']} labels={{ month: 'Month', year: 'Year', all: 'All time' }} value={period} onChange={setPeriod} style={{ flex: 1 }} />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(t) => String(t.id)}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}
        initialNumToRender={20}
        renderSectionHeader={({ section }) => (
          <View>
            {section.monthKey && balances.get(section.monthKey) ? <MonthHeader key={section.monthKey} row={balances.get(section.monthKey)!} /> : null}
            <View style={{ paddingHorizontal: 18 }}><DayHeader date={section.title} items={section.data} /></View>
          </View>
        )}
        renderItem={({ item: t, index, section }) => {
          const first = index === 0, last = index === section.data.length - 1;
          return (
            <RowIn index={index} since={shownAt.current}><View style={{ marginHorizontal: 18, backgroundColor: c.card, overflow: 'hidden', borderTopLeftRadius: first ? 20 : 0, borderTopRightRadius: first ? 20 : 0, borderBottomLeftRadius: last ? 20 : 0, borderBottomRightRadius: last ? 20 : 0, borderLeftWidth: dark ? StyleSheet.hairlineWidth : 0, borderRightWidth: dark ? StyleSheet.hairlineWidth : 0, borderTopWidth: dark && first ? StyleSheet.hairlineWidth : 0, borderBottomWidth: dark && last ? StyleSheet.hairlineWidth : 0, borderColor: c.border }}>
              <SwipeRow onEdit={() => nav.push({ name: 'add', id: t.id })} onDelete={() => confirm('Delete entry?', (t.description || label(t.main)) + ' · ₹' + t.amount, () => { void deleteEntry(t); })}>
                <View style={{ backgroundColor: c.card, paddingHorizontal: 14 }}>
                  <TxRow t={t} last={last}
                    onPress={() => nav.push({ name: 'add', id: t.id })}
                    onLongPress={() => confirm('Delete entry?', (t.description || label(t.main)) + ' · ₹' + t.amount, () => { void deleteEntry(t); })} />
                </View>
              </SwipeRow>
            </View></RowIn>
          );
        }}
        ListEmptyComponent={
          <Empty icon={q || activeFilters || type !== 'All' ? 'filter-remove-outline' : 'receipt-text-plus-outline'}
            title={q || activeFilters || type !== 'All' ? 'Nothing matches' : 'No entries in this period'}
            text={q || tag || activeFilters || type !== 'All' ? 'Try another search or clear the filters.' : 'Tap + to add one.'}
            action={q || activeFilters || type !== 'All' ? 'Clear filters' : 'Add entry'}
            onAction={() => { if (q || tag || activeFilters || type !== 'All') { setQ(''); setTag(''); setCat(''); setAcct(''); setOnlyOwed(false); setType('All'); } else nav.push({ name: 'add' }); }} />
        }
      />

      <Sheet visible={filters} title="Filters" onClose={() => setFilters(false)}>
        <View style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
          <Select label="Category" value={cat} options={s.mains.map((m) => m.name)} onChange={setCat} allowClear placeholder="All categories" display={label} iconFor={(v) => <CatBadge name={v} type={s.tm.get(v)} size={28} />} />
          <Select label="Account" value={acct} options={s.accounts.map((a) => a.name)} onChange={setAcct} allowClear placeholder="All accounts"
            iconFor={(v) => { const a = s.accounts.find((x) => x.name === v); const k = kindStyle(a?.kind ?? ''); return <Badge icon={k.icon} color={k.grad[0]} size={28} />; }} />
          <Chip icon="account-cash" label="Only entries where someone owes me" active={onlyOwed} color={c.amber} onPress={() => setOnlyOwed(!onlyOwed)} />
          <View style={{ flexDirection: 'row', marginTop: 10 }}>
            <Btn kind="ghost" title="Clear" onPress={() => { setCat(''); setAcct(''); setOnlyOwed(false); }} style={{ flex: 1, marginRight: 10 }} />
            <Btn title="Show results" onPress={() => setFilters(false)} style={{ flex: 1.4 }} />
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}

function SumPill({ label: lab, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  const { c, dark } = useTheme();
  const shadow = useShadow();
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: 18, padding: 12, borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.border, ...shadow }}>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: color + '1F', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}><Icon name={icon} size={18} color={color} /></View>
      <View style={{ flex: 1 }}>
        <Sub numberOfLines={1}>{lab}</Sub>
        <Money value={value} size={16} weight="800" />
      </View>
    </View>
  );
}

/** First-screenful rows fade in one after another; any row drawn later just appears. */
function RowIn({ index, since, children }: { index: number; since: number; children?: React.ReactNode }) {
  const fresh = useRef(Date.now() - since < 600).current;
  if (!fresh) return <>{children}</>;
  return <FadeIn delay={stagger(index)} y={10} duration={300}>{children}</FadeIn>;
}
