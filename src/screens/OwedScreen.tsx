import React, { useMemo } from 'react';
import { View } from 'react-native';
import { LENT, owed, RECEIVED_BACK } from '../calc';
import { fmtAmt } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { dayLabel } from '../txrow';
import type { Tx } from '../types';
import { Badge, Card, CatBadge, Empty, label, Money, Row, Screen, Sub, T, useTheme, FadeIn, stagger } from '../ui';

interface Item { t: Tx; o: number; why: string }
interface Group { who: string; total: number; items: Item[] }

/** Everything that adds up to "Others owe me", grouped by person, each entry with the reason it counts. */
export default function OwedScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const { groups, total } = useMemo(() => {
    const m = new Map<string, Group>();
    let total = 0;
    for (const t of s.tx) {
      const o = owed(t, s.tm);
      if (Math.abs(o) < 0.005) continue;
      const lent = t.sub === LENT, back = t.sub === RECEIVED_BACK;
      const name = (t.splitWith || '').trim() || (lent || back ? (t.description || '').trim() : '') || 'No name';
      const why = lent ? 'Lent ₹' + fmtAmt(t.amount) + (t.repaid ? ' · paid back ₹' + fmtAmt(t.repaid) : '')
        : back ? 'Received back ₹' + fmtAmt(t.amount)
        : 'Their share ₹' + fmtAmt(t.share) + ' of ₹' + fmtAmt(t.amount) + (t.repaid ? ' · paid back ₹' + fmtAmt(t.repaid) : '');
      const key = name.toLowerCase();
      const g = m.get(key) ?? { who: name, total: 0, items: [] };
      g.total += o; g.items.push({ t, o, why }); m.set(key, g); total += o;
    }
    const groups = [...m.values()].sort((a, b) => b.total - a.total);
    for (const g of groups) g.items.sort((a, b) => (a.t.date < b.t.date ? 1 : a.t.date > b.t.date ? -1 : b.t.id - a.t.id));
    return { groups, total };
  }, [s.tx, s.tm]);

  return (
    <Screen title="Others owe me" onBack={nav.pop} subtitle="Every entry counted in the total">
      <Card>
        <Sub>Still to receive</Sub>
        <Money animate value={total} size={30} weight="800" color={c.amber} />
        <Sub style={{ marginTop: 8 }}>Tap an entry to edit it, for example to record what has been paid back. A split bill counts its share minus Repaid, money lent counts the full amount minus Repaid, and money received back reduces it.</Sub>
      </Card>
      {groups.length === 0 && <Empty icon="check-circle-outline" title="Nobody owes you" text="Entries with an Others' Share, or Lent to Someone, show up here until they are paid back." />}
      {groups.map((g, idx) => (
        <FadeIn key={g.who} delay={stagger(idx)} y={10} duration={320}><Card pad={6} style={{ paddingHorizontal: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
            <Badge icon="account" color={c.amber} size={36} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <T weight="800" size={15.5} numberOfLines={1}>{g.who}</T>
              <Sub>{g.items.length} {g.items.length === 1 ? 'entry' : 'entries'}</Sub>
            </View>
            <Money value={g.total} size={16} weight="800" color={g.total > 0 ? c.amber : c.green} />
          </View>
          {g.items.map(({ t, o, why }, k) => (
            <Row key={t.id} last={k === g.items.length - 1} onPress={() => nav.push({ name: 'add', id: t.id })}
              left={<CatBadge name={t.main} type={s.tm.get(t.main)} size={36} />}
              title={t.description || t.sub || label(t.main)}
              sub={<View><Sub numberOfLines={1} style={{ marginTop: 2 }}>{dayLabel(t.date)} · {label(t.main)}{t.sub ? ' · ' + t.sub : ''}</Sub><Sub numberOfLines={1} style={{ color: c.amber, fontWeight: '600' }}>{why}</Sub></View>}
              right={<Money value={o} size={15} color={o > 0 ? c.amber : c.green} />} />
          ))}
        </Card></FadeIn>
      ))}
    </Screen>
  );
}
