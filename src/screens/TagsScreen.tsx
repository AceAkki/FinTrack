import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { typeOf } from '../calc';
import { SearchInput } from '../components/inputs';
import { fmt, prettyDate } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { tagsOf, tagStats, type TagStat } from '../tags';
import { TxRow } from '../txrow';
import { Card, CatBadge, Empty, Icon, label, Line, Money, Screen, Seg, Sub, T, useTheme } from '../ui';

type Sort = 'recent' | 'spent' | 'name';
const rs = (v: number) => '₹' + fmt(Math.round(v));
const span = (a: string, b: string) => (a === b ? prettyDate(a) : prettyDate(a) + ' – ' + prettyDate(b));

/** Every tag with its totals; with `tag`, one tag's totals, categories and entries. */
export default function TagsScreen({ tag }: { tag?: string }) {
  return tag ? <TagDetail tag={tag} /> : <TagList />;
}

function TagList() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const all = useMemo(() => tagStats(s.tx, (t) => typeOf(t, s.tm)), [s.tx, s.tm]);
  const rows = useMemo(() => {
    const ql = q.trim().replace(/^#/, '').toLowerCase();
    const list = ql ? all.filter((x) => x.tag.includes(ql)) : [...all];
    if (sort === 'recent') list.sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : a.tag.localeCompare(b.tag)));
    else if (sort === 'spent') list.sort((a, b) => b.spent - a.spent);
    else list.sort((a, b) => a.tag.localeCompare(b.tag));
    return list;
  }, [all, q, sort]);
  return (
    <Screen title="Tags" onBack={nav.pop}>
      {all.length === 0 ? (
        <Empty icon="pound" title="No tags yet" text="Add a tag like #goa-trip to entries on the Add screen. Then see what each trip, event or project cost here, across all categories." />
      ) : (
        <View>
          <SearchInput value={q} onChangeText={setQ} placeholder={'Search ' + all.length + (all.length === 1 ? ' tag' : ' tags')} style={{ marginBottom: 12 }} />
          <Seg<Sort> small options={['recent', 'spent', 'name']} labels={{ recent: 'Recent', spent: 'Most spent', name: 'A–Z' }} value={sort} onChange={setSort} style={{ marginBottom: 12 }} />
          <Card pad={6} style={{ paddingHorizontal: 14 }}>
            {rows.length === 0 && <Sub style={{ paddingVertical: 14 }}>No tag matches “{q}”.</Sub>}
            {rows.map((r, i) => <TagRow key={r.tag} r={r} last={i === rows.length - 1} onPress={() => nav.push({ name: 'tags', tag: r.tag })} />)}
          </Card>
          <Sub>Spent is your share. Tap a tag for its categories and entries.</Sub>
        </View>
      )}
    </Screen>
  );
}

function TagRow({ r, last, onPress }: { r: TagStat; last: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={'Tag ' + r.tag}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.border, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.primary + '18', alignItems: 'center', justifyContent: 'center' }}><Icon name="pound" size={19} color={c.primary} /></View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <T weight="700" size={15} numberOfLines={1}>{r.tag}</T>
        <Sub numberOfLines={1}>{r.count} {r.count === 1 ? 'entry' : 'entries'} · {span(r.first, r.last)}</Sub>
      </View>
      <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
        {r.spent > 0.5 && <T weight="800" size={14.5} num>{rs(r.spent)}</T>}
        {r.income > 0.5 && <T weight="700" size={12.5} num color={c.green}>+{rs(r.income)}</T>}
        {r.spent <= 0.5 && r.income <= 0.5 && r.invested > 0.5 && <T weight="700" size={13} num color={c.purple}>{rs(r.invested)}</T>}
      </View>
    </Pressable>
  );
}

function TagDetail({ tag }: { tag: string }) {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const items = useMemo(() => s.tx.filter((t) => t.notes.includes('#') && tagsOf(t.notes).includes(tag))
    .sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1)), [s.tx, tag]);
  const st = useMemo(() => tagStats(items, (t) => typeOf(t, s.tm)).find((x) => x.tag === tag), [items, s.tm, tag]);
  const cats = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of items) if (typeOf(t, s.tm) === 'Expense') m.set(t.main, (m.get(t.main) ?? 0) + t.amount - t.share);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [items, s.tm]);
  if (!st) return <Screen title={'#' + tag} onBack={nav.pop}><Empty icon="pound" title="No entries with this tag" /></Screen>;
  const net = st.income - st.spent - st.invested;
  return (
    <Screen title={'#' + tag} onBack={nav.pop} subtitle={st.count + (st.count === 1 ? ' entry · ' : ' entries · ') + span(st.first, st.last)}>
      <Card>
        <Sub>Spent (your share)</Sub>
        <Money value={st.spent} size={28} weight="800" />
        {(st.income > 0.5 || st.invested > 0.5) && (
          <View style={{ marginTop: 8 }}>
            {st.income > 0.5 && <Line label="Income" value={rs(st.income)} color={c.green} />}
            {st.invested > 0.5 && <Line label="Invested" value={rs(st.invested)} color={c.purple} />}
            <Line label={net >= 0 ? 'Net in' : 'Net out'} value={rs(Math.abs(net))} bold color={net >= 0 ? c.green : c.red} />
          </View>
        )}
      </Card>
      {cats.length > 0 && (
        <Card pad={6} style={{ paddingHorizontal: 14 }}>
          <T weight="800" size={15} style={{ paddingTop: 10, paddingBottom: 4 }}>By category</T>
          {cats.map(([name, v], i) => (
            <View key={name} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: i === cats.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
              <CatBadge name={name} type="Expense" size={34} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <T weight="600" size={14}>{label(name)}</T>
                <View style={{ height: 5, borderRadius: 3, backgroundColor: c.input, marginTop: 5, overflow: 'hidden' }}>
                  <View style={{ width: (st.spent > 0 ? (v / st.spent) * 100 : 0) + '%', height: 5, borderRadius: 3, backgroundColor: c.primary }} />
                </View>
              </View>
              <View style={{ alignItems: 'flex-end', marginLeft: 10 }}>
                <T weight="700" size={14} num>{rs(v)}</T>
                <Sub>{st.spent > 0 ? Math.round((v / st.spent) * 100) : 0}%</Sub>
              </View>
            </View>
          ))}
        </Card>
      )}
      <Card pad={6} style={{ paddingHorizontal: 14 }}>
        <T weight="800" size={15} style={{ paddingTop: 10, paddingBottom: 4 }}>Entries</T>
        {items.map((t, i) => <TxRow key={t.id} t={t} showDate last={i === items.length - 1} onPress={() => nav.push({ name: 'add', id: t.id })} />)}
      </Card>
    </Screen>
  );
}
