import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { budgetLines, yearsIn } from '../calc';
import { fmt, MONTHS, num, pct } from '../format';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { Card, Line, MonthBar, Progress, Screen, Select, Sub, T, useTheme } from '../ui';
import { Pressable } from 'react-native';

export default function BudgetScreen() {
  const s = useStore();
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
  return (
    <Screen title="Budget">
      <MonthBar year={year} month={month} onYear={setYear} onMonth={setMonth} years={years} />
      <Card>
        <T bold size={15} style={{ marginBottom: 6 }}>{MONTHS[month]} {year}</T>
        <Line label="Total budget" value={fmt(total.b)} />
        <Line label="Spent" value={fmt(total.s)} color={total.s > total.b ? c.red : undefined} />
        <Line label="Remaining" value={fmt(total.b - total.s)} bold />
        {total.b > 0 && <Progress value={total.s / total.b} color={total.s > total.b ? c.red : c.primary} />}
      </Card>
      {lines.length === 0 && <Sub style={{ marginBottom: 10 }}>No budgets yet. Add one below.</Sub>}
      {lines.map((l) => (
        <Pressable key={l.category} onPress={() => setEdit(l.category)}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T bold>{l.category}</T>
              <T bold color={colorOf(l.status)}>{l.status}</T>
            </View>
            <Progress value={l.used ?? 0} color={colorOf(l.status)} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Sub>{fmt(l.spent)} of {fmt(l.monthly)}{l.used != null ? ' (' + pct(l.used) + ')' : ''}</Sub>
              <Sub>{l.remaining >= 0 ? fmt(l.remaining) + ' left' : fmt(-l.remaining) + ' over'}</Sub>
            </View>
            <Sub style={{ marginTop: 4 }}>Year to date: {fmt(l.ytdSpent)} of {fmt(l.ytdBudget)}</Sub>
          </Card>
        </Pressable>
      ))}
      <Select label="Add a budget for..." value="" options={unbudgeted} onChange={(v) => v && setEdit(v)} placeholder="Pick a category" />
      <Sub>Tap a budget to change it. Set it to 0 to remove it. Year-to-date budget assumes the same amount every month since January.</Sub>
      <PromptModal visible={edit != null} title={'Monthly budget - ' + (edit ?? '')} keyboard="decimal-pad" initial={edit ? String(s.budgets.find((b) => b.category === edit)?.monthly ?? '') : ''}
        onCancel={() => setEdit(null)} onSubmit={async (v) => { const cat = edit; setEdit(null); if (cat) await s.saveBudget(cat, num(v)); }} />
    </Screen>
  );
}
