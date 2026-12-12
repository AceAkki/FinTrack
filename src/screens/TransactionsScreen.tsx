import React, { useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { checkTx, myAmount, owed, yearsIn } from '../calc';
import { kindStyle, label } from '../catstyle';
import { useNav } from '../nav';
import { useStore } from '../store';
import { DayHeader, TxRow } from '../txrow';
import type { Tx, TxType } from '../types';
import { Badge, Btn, CatBadge, Chip, confirm, Empty, Icon, IconBtn, Money, MonthBar, Screen, Select, Sheet, Sub, T, TYPE_COLOR, useShadow, useTheme, NO_OUTLINE, TextInput } from '../ui';

type Period = 'month' | 'year' | 'all';
const TYPE_ICON: Record<TxType, string> = { Expense: 'arrow-top-right', Income: 'arrow-bottom-left', Investment: 'chart-line', Transfer: 'swap-horizontal' };

export default function TransactionsScreen() {
  const s = useStore();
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
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [onlyOwed, setOnlyOwed] = useState(false);
  const [filters, setFilters] = useState(false);
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const prefix = period === 'all' ? '' : period === 'year' ? String(year) : year + '-' + String(month + 1).padStart(2, '0');
    const out: Tx[] = [];
    for (let i = s.tx.length - 1; i >= 0; i--) {
      const t = s.tx[i];
      if (prefix && !t.date.startsWith(prefix)) continue;
      if (type !== 'All' && s.tm.get(t.main) !== type) continue;
      if (cat && t.main !== cat) continue;
      const from = t.account || (s.tm.get(t.main) === 'Transfer' ? '' : s.defaultAccount);
      if (acct && from !== acct && t.toAccount !== acct) continue;
      if (ql && !(t.description + ' ' + t.main + ' ' + label(t.main) + ' ' + t.sub + ' ' + t.notes + ' ' + t.splitWith).toLowerCase().includes(ql)) continue;
      if (onlyIssues && !checkTx(t, s.mains, s.accounts)) continue;
      if (onlyOwed && Math.abs(owed(t, s.tm)) < 0.005) continue;
      out.push(t);
    }
    out.sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
    return out;
  }, [s.tx, s.tm, s.mains, s.accounts, s.defaultAccount, period, year, month, type, cat, acct, q, onlyIssues, onlyOwed]);

  const sections = useMemo(() => {
    const out: { title: string; data: Tx[] }[] = [];
    for (const t of list) {
      const last = out[out.length - 1];
      if (last && last.title === t.date) last.data.push(t); else out.push({ title: t.date, data: [t] });
    }
    return out;
  }, [list]);

  const total = useMemo(() => {
    let e = 0, i = 0;
    for (const t of list) { const ty = s.tm.get(t.main); if (ty === 'Expense') e += myAmount(t); else if (ty === 'Income') i += t.amount; }
    return { e, i };
  }, [list, s.tm]);
  const issues = useMemo(() => s.tx.filter((t) => checkTx(t, s.mains, s.accounts)).length, [s.tx, s.mains, s.accounts]);
  const activeFilters = (cat ? 1 : 0) + (acct ? 1 : 0) + (onlyIssues ? 1 : 0) + (onlyOwed ? 1 : 0);

  const header = (
    <View style={{ paddingHorizontal: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: 16, paddingHorizontal: 14, minHeight: 48, borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.border, ...shadow }}>
          <Icon name="magnify" size={20} color={c.faint} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search entries, people, notes" placeholderTextColor={c.faint} style={[NO_OUTLINE, { flex: 1, color: c.text, fontSize: 15, marginLeft: 8, paddingVertical: 10 }]} />
          {q !== '' && <IconBtn icon="close-circle" size={30} bg="transparent" color={c.faint} onPress={() => setQ('')} label="Clear search" />}
        </View>
        <View style={{ marginLeft: 10 }}>
          <IconBtn icon="tune-variant" onPress={() => setFilters(true)} color={activeFilters ? c.onPrimary : c.text} bg={activeFilters ? c.primary : c.card} size={48} label="Filters" />
          {activeFilters > 0 && <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: c.red, alignItems: 'center', justifyContent: 'center' }}><T size={10.5} weight="800" color="#FFFFFF">{activeFilters}</T></View>}
        </View>
      </View>
      {period !== 'all' && <MonthBar year={year} month={period === 'month' ? month : undefined} onYear={setYear} onMonth={period === 'month' ? setMonth : undefined} years={years} />}
      <View style={{ flexDirection: 'row', marginBottom: 6 }}>
        <SumPill label="Spent (your share)" value={total.e} color={c.red} icon="arrow-top-right" />
        <View style={{ width: 10 }} />
        <SumPill label="Income" value={total.i} color={c.green} icon="arrow-bottom-left" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8, marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18 }}>
        {(['All', 'Expense', 'Income', 'Investment', 'Transfer'] as const).map((t) => (
          <Chip key={t} label={t} icon={t === 'All' ? undefined : TYPE_ICON[t]} active={type === t} color={t === 'All' ? undefined : TYPE_COLOR(c, t)} onPress={() => setType(t)} />
        ))}
      </ScrollView>
      {(cat || acct || onlyIssues || onlyOwed) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cat !== '' && <Chip icon="close" label={label(cat)} active onPress={() => setCat('')} />}
          {acct !== '' && <Chip icon="close" label={acct} active onPress={() => setAcct('')} />}
          {onlyIssues && <Chip icon="close" label="Needs a look" active color={c.amber} onPress={() => setOnlyIssues(false)} />}
          {onlyOwed && <Chip icon="close" label="Owed to me" active color={c.amber} onPress={() => setOnlyOwed(false)} />}
        </View>
      )}
      <Sub style={{ marginTop: 2 }}>{list.length} {list.length === 1 ? 'entry' : 'entries'} · long-press an entry to delete it</Sub>
    </View>
  );

  return (
    <Screen scroll={false} title="Entries" right={issues > 0 ? <Chip icon="alert-circle-outline" label={String(issues)} active={onlyIssues} color={c.amber} onPress={() => setOnlyIssues(!onlyIssues)} /> : undefined}>
      <View style={{ paddingHorizontal: 18, flexDirection: 'row', marginBottom: 12 }}>
        {(['month', 'year', 'all'] as Period[]).map((p) => <Chip key={p} label={p === 'month' ? 'Month' : p === 'year' ? 'Year' : 'All time'} active={period === p} onPress={() => setPeriod(p)} />)}
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(t) => String(t.id)}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}
        initialNumToRender={20}
        renderSectionHeader={({ section }) => <View style={{ paddingHorizontal: 18 }}><DayHeader date={section.title} items={section.data} /></View>}
        renderItem={({ item: t, index, section }) => {
          const first = index === 0, last = index === section.data.length - 1;
          return (
            <View style={{ marginHorizontal: 18, backgroundColor: c.card, paddingHorizontal: 14, borderTopLeftRadius: first ? 20 : 0, borderTopRightRadius: first ? 20 : 0, borderBottomLeftRadius: last ? 20 : 0, borderBottomRightRadius: last ? 20 : 0, borderLeftWidth: dark ? StyleSheet.hairlineWidth : 0, borderRightWidth: dark ? StyleSheet.hairlineWidth : 0, borderTopWidth: dark && first ? StyleSheet.hairlineWidth : 0, borderBottomWidth: dark && last ? StyleSheet.hairlineWidth : 0, borderColor: c.border }}>
              <TxRow t={t} last={last}
                onPress={() => nav.push({ name: 'add', id: t.id })}
                onLongPress={() => confirm('Delete entry?', (t.description || label(t.main)) + ' · ₹' + t.amount, () => s.removeTx(t.id))} />
            </View>
          );
        }}
        ListEmptyComponent={
          <Empty icon={q || activeFilters || type !== 'All' ? 'filter-remove-outline' : 'receipt-text-plus-outline'}
            title={q || activeFilters || type !== 'All' ? 'Nothing matches' : 'No entries in this period'}
            text={q || activeFilters || type !== 'All' ? 'Try another search or clear the filters.' : 'Tap + to add one.'}
            action={q || activeFilters || type !== 'All' ? 'Clear filters' : 'Add entry'}
            onAction={() => { if (q || activeFilters || type !== 'All') { setQ(''); setCat(''); setAcct(''); setOnlyIssues(false); setOnlyOwed(false); setType('All'); } else nav.push({ name: 'add' }); }} />
        }
      />

      <Sheet visible={filters} title="Filters" onClose={() => setFilters(false)}>
        <View style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
          <Select label="Category" value={cat} options={s.mains.map((m) => m.name)} onChange={setCat} allowClear placeholder="All categories" display={label} iconFor={(v) => <CatBadge name={v} type={s.tm.get(v)} size={28} />} />
          <Select label="Account" value={acct} options={s.accounts.map((a) => a.name)} onChange={setAcct} allowClear placeholder="All accounts"
            iconFor={(v) => { const a = s.accounts.find((x) => x.name === v); const k = kindStyle(a?.kind ?? ''); return <Badge icon={k.icon} color={k.grad[0]} size={28} />; }} />
          <Chip icon="alert-circle-outline" label={'Only entries that need a look (' + issues + ')'} active={onlyIssues} color={c.amber} onPress={() => setOnlyIssues(!onlyIssues)} />
          <Chip icon="account-cash" label="Only entries where someone owes me" active={onlyOwed} color={c.amber} onPress={() => setOnlyOwed(!onlyOwed)} />
          <View style={{ flexDirection: 'row', marginTop: 10 }}>
            <Btn kind="ghost" title="Clear" onPress={() => { setCat(''); setAcct(''); setOnlyIssues(false); setOnlyOwed(false); }} style={{ flex: 1, marginRight: 10 }} />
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
