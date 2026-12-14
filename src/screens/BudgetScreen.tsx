import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { budgetLines, yearsIn } from '../calc';
import { catStyle, label } from '../catstyle';
import { fmt, MONTHS, num, pct } from '../format';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { Badge, Card, CatBadge, Donut, Empty, Icon, Money, MonthBar, Progress, Screen, Select, Seg, Sub, T, useTheme, FadeIn, stagger } from '../ui';

export default function BudgetScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [edit, setEdit] = useState<string | null>(null);
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);
  const lines = useMemo(() => budgetLines(s.tx, s.mains, s.budgets, year, month), [s.tx, s.mains, s.budgets, year, month]);
  const unbudgeted = s.mains.filter((m) => m.type === 'Expense' && !s.budgets.some((b) => b.category === m.name)).map((m) => m.name);
  const total = lines.reduce((a, l) => ({ b: a.b + l.monthly, s: a.s + l.spent }), { b: 0, s: 0 });
  const colorOf = (st: string) => (st === 'Over budget' ? c.red : st === 'Near limit' ? c.amber : c.green);
  const used = total.b > 0 ? total.s / total.b : 0;
  const ringColor = used > 1 ? c.red : used >= 0.8 ? c.amber : c.primary;
  const sorted = [...lines].sort((a, b) => (b.used ?? 0) - (a.used ?? 0));

  return (
    <Screen title="Stats">
      <View style={{ marginBottom: 14 }}><Seg options={['summary', 'budget'] as const} labels={{ summary: 'Summary', budget: 'Budget' }} value="budget" onChange={(v) => nav.setTab(v)} /></View>
      <MonthBar year={year} month={month} onYear={setYear} onMonth={setMonth} years={years} />

      {lines.length === 0 ? (
        <Card><Empty icon="target" title="No budgets yet" text="Pick a category below and set how much you want to spend on it each month. You'll get an alert at 80% and when it goes over." /></Card>
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Donut size={124} thickness={14} slices={[{ name: 'used', value: Math.min(total.s, total.b), color: ringColor }, { name: 'left', value: Math.max(0, total.b - total.s), color: 'transparent' }]}
              center={<View style={{ alignItems: 'center' }}><T weight="800" size={20} num>{pct(used)}</T><Sub>used</Sub></View>} />
            <View style={{ flex: 1, marginLeft: 18 }}>
              <Sub>Spent of ₹{fmt(total.b)}</Sub>
              <Money animate value={total.s} size={22} weight="800" color={total.s > total.b ? c.red : c.text} />
              <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: 10 }} />
              <Sub>{total.b - total.s >= 0 ? 'Left to spend' : 'Over by'}</Sub>
              <Money animate value={Math.abs(total.b - total.s)} size={17} weight="800" color={total.b - total.s >= 0 ? c.green : c.red} />
            </View>
          </View>
        </Card>
      )}

      {sorted.map((l, idx) => {
        const st = catStyle(l.category, 'Expense');
        const col = colorOf(l.status);
        return (
          <FadeIn key={l.category} delay={stagger(idx)} y={10} duration={320}><Card onPress={() => setEdit(l.category)} pad={14}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Badge icon={st.icon} color={st.color} size={42} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <T weight="700" size={15} numberOfLines={1}>{label(l.category)}</T>
                <Sub>₹{fmt(l.spent)} of ₹{fmt(l.monthly)}</Sub>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: col + '1F', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Icon name={l.status === 'OK' ? 'check-circle' : 'alert-circle'} size={13} color={col} />
                  <T size={11.5} weight="800" color={col} style={{ marginLeft: 4 }}>{l.status}</T>
                </View>
                <T size={13} weight="700" num color={l.remaining >= 0 ? c.sub : c.red} style={{ marginTop: 4 }}>{l.remaining >= 0 ? '₹' + fmt(l.remaining) + ' left' : '₹' + fmt(-l.remaining) + ' over'}</T>
              </View>
            </View>
            <Progress value={l.used ?? 0} color={col} />
            <Sub>Year to date ₹{fmt(l.ytdSpent)} of ₹{fmt(l.ytdBudget)}</Sub>
          </Card></FadeIn>
        );
      })}

      <Select label="Add a budget" value="" options={unbudgeted} onChange={(v) => v && setEdit(v)} placeholder="Pick a category" display={label} iconFor={(v) => <CatBadge name={v} type="Expense" size={28} />} />
      <Sub>Tap a budget to change it; set it to 0 to remove it. The year-to-date budget assumes the same amount every month since January. Showing {MONTHS[month]} {year}.</Sub>
      <PromptModal visible={edit != null} title={'Monthly budget · ' + label(edit ?? '')} keyboard="decimal-pad" initial={edit ? String(s.budgets.find((b) => b.category === edit)?.monthly ?? '') : ''}
        onCancel={() => setEdit(null)} onSubmit={async (v) => { const cat = edit; setEdit(null); if (cat) await s.saveBudget(cat, num(v)); }} />
    </Screen>
  );
}
