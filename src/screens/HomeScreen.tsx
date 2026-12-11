import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { accountBalances, budgetLines, investmentRows, monthlySummary, netWorth, subSplit, topCategories, totalOwed, yearsIn } from '../calc';
import { fmt, MONTHS, pct } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { BarChart, Btn, Card, HBars, Line, MonthBar, Screen, Select, Sub, T, useTheme } from '../ui';

export default function HomeScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [cat, setCat] = useState('');
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);

  const sum = useMemo(() => monthlySummary(s.tx, s.mains, year, s.startBalance, s.startDate), [s.tx, s.mains, year, s.startBalance, s.startDate]);
  const accts = useMemo(() => accountBalances(s.tx, s.accounts, s.mains), [s.tx, s.accounts, s.mains]);
  const inv = useMemo(() => investmentRows(s.tx, s.investments, s.mains), [s.tx, s.investments, s.mains]);
  const owed = useMemo(() => totalOwed(s.tx, s.tm), [s.tx, s.tm]);
  const nw = useMemo(() => netWorth(accts, inv, owed), [accts, inv, owed]);
  const top = useMemo(() => topCategories(s.tx, s.mains, year, month, 10), [s.tx, s.mains, year, month]);
  const bl = useMemo(() => budgetLines(s.tx, s.mains, s.budgets, year, month), [s.tx, s.mains, s.budgets, year, month]);
  const yearExp = sum.byCat.filter((x) => x.type === 'Expense').sort((a, b) => b.total - a.total);
  const yearExpTotal = yearExp.reduce((a, x) => a + x.total, 0);
  const pie = yearExp.slice(0, 5).map((x) => ({ name: x.name, value: x.total }));
  const others = yearExpTotal - pie.reduce((a, x) => a + x.value, 0);
  if (others > 0.5) pie.push({ name: 'All others', value: others });
  const catList = useMemo(() => s.mains.filter((m) => m.type !== 'Transfer').map((m) => m.name), [s.mains]);
  const catTrend = sum.byCat.find((x) => x.name === cat);
  const subs = useMemo(() => (cat ? subSplit(s.tx, cat, year) : []), [s.tx, cat, year]);

  const sum1 = (a: number[]) => a.reduce((x, v) => x + v, 0);
  const yInc = sum1(sum.income), yExp = sum1(sum.expense), yInv = sum1(sum.invest);
  const over = bl.filter((b) => b.status === 'Over budget').length, near = bl.filter((b) => b.status === 'Near limit').length;

  return (
    <Screen title="Dashboard" right={<Btn small title="+ Add" onPress={() => nav.push({ name: 'add' })} style={{ backgroundColor: c.card }} kind="ghost" />}>
      <MonthBar year={year} month={month} onYear={setYear} onMonth={setMonth} years={years} />

      <Card>
        <T bold size={15} style={{ marginBottom: 6 }}>{MONTHS[month]} {year}</T>
        <Line label="Income" value={fmt(sum.income[month])} color={c.green} />
        <Line label="Expenses" value={fmt(sum.expense[month])} color={c.red} />
        <Line label="Investments" value={fmt(sum.invest[month])} color={c.purple} />
        <Line label="Left over" value={fmt(sum.leftOver[month])} bold color={sum.leftOver[month] < 0 ? c.red : c.text} />
        <Line label="Closing balance" value={fmt(sum.closing[month])} />
        {(over > 0 || near > 0) && <Sub style={{ marginTop: 6 }}>Budget: {over} over, {near} near the limit</Sub>}
      </Card>

      <Card>
        <T bold size={15} style={{ marginBottom: 6 }}>Year {year}</T>
        <Line label="Income" value={fmt(yInc)} color={c.green} />
        <Line label="Expenses" value={fmt(yExp)} color={c.red} />
        <Line label="Investments" value={fmt(yInv)} color={c.purple} />
        <Line label="Left over" value={fmt(yInc - yExp - yInv)} bold />
        <Line label="Savings rate" value={yInc > 0 ? pct((yInc - yExp) / yInc) : '-'} />
        <Line label="Opening → Closing" value={fmt(sum.opening[0]) + ' → ' + fmt(sum.closing[11])} />
      </Card>

      <Card>
        <T bold size={15} style={{ marginBottom: 6 }}>Net worth</T>
        <Line label="Cash, bank, wallets" value={fmt(nw.cashBank)} />
        <Line label="Credit cards" value={fmt(nw.cards)} color={nw.cards < 0 ? c.red : undefined} />
        <Line label="Investments" value={fmt(nw.investments)} />
        <Line label="Others owe me" value={fmt(nw.owed)} color={c.amber} />
        <Line label="Total" value={fmt(nw.total)} bold />
      </Card>

      <Card>
        <T bold size={15} style={{ marginBottom: 8 }}>Monthly income, expenses and investments</T>
        <BarChart highlight={month} labels={MONTHS} series={[
          { name: 'Income', color: c.green, values: sum.income },
          { name: 'Expenses', color: c.red, values: sum.expense },
          { name: 'Investments', color: c.purple, values: sum.invest },
        ]} />
      </Card>

      <Card>
        <T bold size={15} style={{ marginBottom: 8 }}>Top expense categories - {MONTHS[month]}</T>
        <HBars items={top} color={c.primary} onPress={setCat} />
      </Card>

      <Card>
        <T bold size={15} style={{ marginBottom: 8 }}>Expense share - top 5 ({year})</T>
        <HBars items={pie} color={c.amber} total={yearExpTotal} onPress={(n) => n !== 'All others' && setCat(n)} />
      </Card>

      <Card>
        <T bold size={15} style={{ marginBottom: 8 }}>Look at one category</T>
        <Select label="Category" value={cat} options={catList} onChange={setCat} placeholder="Pick a category" allowClear />
        {cat !== '' && (
          <View>
            <Sub style={{ marginBottom: 6 }}>Monthly trend - {cat} ({year})</Sub>
            <BarChart highlight={month} labels={MONTHS} series={[{ name: cat, color: c.amber, values: catTrend ? catTrend.months : Array(12).fill(0) }]} height={110} />
            <Sub style={{ marginTop: 12, marginBottom: 6 }}>By sub category ({year})</Sub>
            <HBars items={subs} color={c.purple} />
          </View>
        )}
      </Card>
    </Screen>
  );
}
