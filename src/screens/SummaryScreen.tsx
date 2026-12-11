import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { monthlySummary, yearsIn } from '../calc';
import { fmt, MONTHS } from '../format';
import { useStore } from '../store';
import { MonthBar, Screen, T, useTheme } from '../ui';

interface TRow { label: string; cells: number[]; total?: number | null; bold?: boolean; color?: string; head?: boolean }
const LW = 132, CW = 74, TW = 88;

function Table({ rows }: { rows: TRow[] }) {
  const { c } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator>
      <View>
        <View style={{ flexDirection: 'row', backgroundColor: c.primary }}>
          <T bold color={c.onPrimary} style={{ width: LW, padding: 6 }}> </T>
          {MONTHS.map((m) => <T key={m} bold color={c.onPrimary} style={{ width: CW, padding: 6, textAlign: 'right' }}>{m}</T>)}
          <T bold color={c.onPrimary} style={{ width: TW, padding: 6, textAlign: 'right' }}>Year</T>
        </View>
        {rows.map((r, i) => (
          <View key={r.label + i} style={{ flexDirection: 'row', backgroundColor: r.head ? c.input : i % 2 ? c.card : c.bg }}>
            <T bold={r.bold || r.head} numberOfLines={1} color={r.color} style={{ width: LW, padding: 6 }}>{r.label}</T>
            {r.head ? null : r.cells.map((v, k) => <T key={k} bold={r.bold} color={r.color ?? (v < 0 ? c.red : undefined)} size={12} style={{ width: CW, padding: 6, textAlign: 'right' }}>{Math.abs(v) < 0.5 ? '-' : fmt(v)}</T>)}
            {r.head ? <T style={{ width: CW * 12 + TW }}> </T> : <T bold size={12} color={r.color} style={{ width: TW, padding: 6, textAlign: 'right' }}>{r.total == null ? '' : fmt(r.total)}</T>}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export default function SummaryScreen() {
  const s = useStore();
  const { c } = useTheme();
  const [year, setYear] = useState(new Date().getFullYear());
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);
  const sum = useMemo(() => monthlySummary(s.tx, s.mains, year, s.startBalance, s.startDate), [s.tx, s.mains, year, s.startBalance, s.startDate]);
  const add = (a: number[]) => a.reduce((x, v) => x + v, 0);
  const overview: TRow[] = [
    { label: 'Income', cells: sum.income, total: add(sum.income), color: c.green, bold: true },
    { label: 'Expenses', cells: sum.expense, total: add(sum.expense), color: c.red, bold: true },
    { label: 'Investments', cells: sum.invest, total: add(sum.invest), color: c.purple, bold: true },
    { label: 'Left over', cells: sum.leftOver, total: add(sum.leftOver), bold: true },
    { label: 'Opening balance', cells: sum.opening, total: sum.opening[0] },
    { label: 'Closing balance', cells: sum.closing, total: sum.closing[11], bold: true },
  ];
  const block = (type: string, title: string): TRow[] => {
    const cats = sum.byCat.filter((x) => x.type === type).sort((a, b) => b.total - a.total);
    return cats.length ? [{ label: title, cells: [], head: true }, ...cats.map((x) => ({ label: x.name, cells: x.months, total: x.total }))] : [];
  };
  return (
    <Screen title="Monthly Summary" scroll={false}>
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 90 }}>
        <MonthBar year={year} onYear={setYear} years={years} />
        <T size={12} color={c.sub} style={{ marginBottom: 8 }}>Opening balance = starting balance (Accounts) + everything earned minus spent and invested before that month. Swipe sideways to see all months.</T>
        <Table rows={overview} />
        <View style={{ height: 14 }} />
        <Table rows={[...block('Income', 'INCOME by category'), ...block('Expense', 'EXPENSES by category'), ...block('Investment', 'INVESTMENTS by category')]} />
      </ScrollView>
    </Screen>
  );
}
