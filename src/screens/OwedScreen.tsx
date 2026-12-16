import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { BORROWED, iOwe, LENT, owed, PAID_BACK, RECEIVED_BACK } from '../calc';
import { fmtAmt } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { dayLabel } from '../txrow';
import type { Tx } from '../types';
import { Badge, Card, CatBadge, Empty, label, Money, Row, Screen, Seg, Sub, T, useTheme, FadeIn, stagger } from '../ui';

interface Item { t: Tx; o: number; why: string }
interface Group { who: string; total: number; items: Item[] }

/**
 * Money between you and other people, grouped by person, each entry with the reason it counts.
 * "Others owe me": split shares and money lent. "I owe": money borrowed, less what you have paid back.
 */
export default function OwedScreen({ mode: initial = 'owed' }: { mode?: 'owed' | 'iowe' }) {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [mode, setMode] = useState<'owed' | 'iowe'>(initial);
  const mine = mode === 'iowe';
  const tint = mine ? c.red : c.amber;
  const { groups, total } = useMemo(() => {
    const m = new Map<string, Group>();
    let total = 0;
    for (const t of s.tx) {
      const o = mine ? iOwe(t, s.tm) : owed(t, s.tm);
      if (Math.abs(o) < 0.005) continue;
      const personal = mine || t.sub === LENT || t.sub === RECEIVED_BACK;
      const name = (t.splitWith || '').trim() || (personal ? (t.description || '').trim() : '') || 'No name';
      const paid = t.repaid ? ' · paid back ₹' + fmtAmt(t.repaid) : '';
      const why = t.sub === LENT ? 'Lent ₹' + fmtAmt(t.amount) + paid
        : t.sub === RECEIVED_BACK ? 'Received back ₹' + fmtAmt(t.amount)
        : t.sub === BORROWED ? 'Borrowed ₹' + fmtAmt(t.amount) + paid
        : t.sub === PAID_BACK ? 'Paid back ₹' + fmtAmt(t.amount)
        : 'Their share ₹' + fmtAmt(t.share) + ' of ₹' + fmtAmt(t.amount) + paid;
      const key = name.toLowerCase();
      const g = m.get(key) ?? { who: name, total: 0, items: [] };
      g.total += o; g.items.push({ t, o, why }); m.set(key, g); total += o;
    }
    const groups = [...m.values()].sort((a, b) => b.total - a.total);
    for (const g of groups) g.items.sort((a, b) => (a.t.date < b.t.date ? 1 : a.t.date > b.t.date ? -1 : b.t.id - a.t.id));
    return { groups, total };
  }, [s.tx, s.tm, mine]);

  return (
    <Screen title={mine ? 'I owe' : 'Others owe me'} onBack={nav.pop} subtitle="Every entry counted in the total">
      <View style={{ marginBottom: 14 }}>
        <Seg options={['owed', 'iowe'] as const} labels={{ owed: 'Others owe me', iowe: 'I owe' }} value={mode} onChange={setMode} />
      </View>
      <Card>
        <Sub>{mine ? 'Still to pay back' : 'Still to receive'}</Sub>
        <Money key={mode} animate value={total} size={30} weight="800" color={tint} />
        <Sub style={{ marginTop: 8 }}>{mine
          ? 'Tap an entry to edit it, for example to record what you have repaid. Money borrowed counts the full amount minus Paid back so far, and a Paid Back to Someone entry reduces it. Net worth subtracts this total.'
          : 'Tap an entry to edit it, for example to record what has been paid back. A split bill counts its share minus Repaid, money lent counts the full amount minus Repaid, and money received back reduces it.'}</Sub>
      </Card>
      {groups.length === 0 && (mine
        ? <Empty icon="check-circle-outline" title="You owe nobody" text="Add a Transfer → Borrowed from Someone when you borrow money. It shows here until you pay it back." />
        : <Empty icon="check-circle-outline" title="Nobody owes you" text="Entries with an Others' Share, or Lent to Someone, show up here until they are paid back." />)}
      {groups.map((g, idx) => (
        <FadeIn key={mode + g.who} delay={stagger(idx)} y={10} duration={320}><Card pad={6} style={{ paddingHorizontal: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
            <Badge icon="account" color={tint} size={36} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <T weight="800" size={15.5} numberOfLines={1}>{g.who}</T>
              <Sub>{g.items.length} {g.items.length === 1 ? 'entry' : 'entries'}</Sub>
            </View>
            <Money value={g.total} size={16} weight="800" color={g.total > 0 ? tint : c.green} />
          </View>
          {g.items.map(({ t, o, why }, k) => (
            <Row key={t.id} last={k === g.items.length - 1} onPress={() => nav.push({ name: 'add', id: t.id })}
              left={<CatBadge name={t.main} type={s.tm.get(t.main)} size={36} />}
              title={t.description || t.sub || label(t.main)}
              sub={<View><Sub numberOfLines={1} style={{ marginTop: 2 }}>{dayLabel(t.date)} · {label(t.main)}{t.sub ? ' · ' + t.sub : ''}</Sub><Sub numberOfLines={1} style={{ color: tint, fontWeight: '600' }}>{why}</Sub></View>}
              right={<Money value={o} size={15} color={o > 0 ? tint : c.green} />} />
          ))}
        </Card></FadeIn>
      ))}
    </Screen>
  );
}
