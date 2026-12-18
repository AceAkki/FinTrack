import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { monthlySummary, yearsIn, type Summary } from '../calc';
import { fmt, MONTHS } from '../format';
import { useStore } from '../store';
import { savingsByMonth, type MonthSaving } from '../savings';
import { catStyle, label } from '../catstyle';
import { PressableScale, SwapIn, useGrow } from '../components/anim';
import { useNav } from '../nav';
import {
  BarChart,
  Card,
  CatBadge,
  Icon,
  IconBtn,
  MonthBar,
  Screen,
  Seg,
  SectionTitle,
  Sub,
  T,
  useShadow,
  useTheme,
} from '../ui';

const inr = (v: number) => (v < 0 ? '−' : '') + '₹' + fmt(Math.abs(v));
const near0 = (v: number) => Math.abs(v) < 0.5;
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
type Kind = 'Expense' | 'Income' | 'Investment';

/** A bar that grows to `frac` of the row (0..1). */
function GrowBar({ frac, color, height = 8, track }: { frac: number; color: string; height?: number; track?: string }) {
  const { c } = useTheme();
  const v = useGrow(Math.max(0, Math.min(1, frac)));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track ?? c.border, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: color, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

/** Jan–Dec pills. The dot says whether the month ended with money left over (green) or overspent (red). */
function MonthStrip({ month, onMonth, leftOver, active }: { month: number; onMonth: (m: number) => void; leftOver: number[]; active: boolean[] }) {
  const { c } = useTheme();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const PILL = 52;
  useEffect(() => { ref.current?.scrollTo({ x: Math.max(0, (month - 2) * (PILL + 8)), animated: true }); }, [month]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18, marginBottom: 12 }} contentContainerStyle={{ paddingHorizontal: 18 }}>
      {MONTHS.map((name, i) => {
        const on = i === month;
        const dot = !active[i] ? 'transparent' : leftOver[i] < 0 ? c.red : c.green;
        return (
          <PressableScale key={name} scaleTo={0.9} onPress={() => onMonth(i)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={FULL[i]}
            style={{ width: PILL, marginRight: 8, paddingVertical: 9, borderRadius: 16, alignItems: 'center',
              backgroundColor: on ? c.primary : c.card, borderWidth: StyleSheet.hairlineWidth, borderColor: on ? c.primary : c.border }}>
            <T size={13} weight={on ? '800' : '600'} color={on ? '#FFFFFF' : active[i] ? c.text : c.faint}>{name}</T>
            <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 5, backgroundColor: on && active[i] ? '#FFFFFF' : dot }} />
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

/** One month: money in vs out as bars, what was left, and how the balance moved. */
function MonthDetail({ month, year, sum, onMonth, sav }: { month: number; year: number; sum: Summary; onMonth: (m: number) => void; sav?: MonthSaving }) {
  const { c } = useTheme();
  const inc = sum.income[month], exp = sum.expense[month], inv = sum.invest[month], left = sum.leftOver[month];
  const scale = Math.max(inc, exp + inv, 1);
  const rate = inc > 0.5 ? Math.round((left / inc) * 100) : null;
  const open = sum.opening[month], close = sum.closing[month];
  const empty = near0(inc) && near0(exp) && near0(inv);
  const lines: [string, number, string][] = [['Income', inc, c.green], ['Expenses', exp, c.red], ['Invested', inv, c.purple]];
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
        <IconBtn icon="chevron-left" size={34} bg={c.bg} label="Previous month" onPress={() => onMonth((month + 11) % 12)} />
        <T size={16} weight="800" style={{ flex: 1, textAlign: 'center' }}>{FULL[month]} {year}</T>
        <IconBtn icon="chevron-right" size={34} bg={c.bg} label="Next month" onPress={() => onMonth((month + 1) % 12)} />
      </View>
      <SwapIn k={year * 12 + month}>
        {empty ? (
          <Sub style={{ textAlign: 'center', paddingVertical: 18 }}>Nothing recorded in {FULL[month]}.</Sub>
        ) : (
          <>
            {lines.map(([name, v, col]) => (
              <View key={name} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: col, marginRight: 8 }} />
                    <T size={13.5} weight="600" color={c.sub}>{name}</T>
                  </View>
                  <T size={14} weight="700" num color={near0(v) ? c.faint : c.text}>{near0(v) ? '–' : inr(v)}</T>
                </View>
                <GrowBar frac={v / scale} color={col} />
              </View>
            ))}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, padding: 14, borderRadius: 16, backgroundColor: (left < 0 ? c.red : c.green) + '18' }}>
              <View style={{ flex: 1 }}>
                <Sub>{left < 0 ? 'Overspent' : 'Left over'}</Sub>
                <T size={22} weight="800" num color={left < 0 ? c.red : c.green}>{inr(left)}</T>
              </View>
              {rate != null && (
                <View style={{ alignItems: 'flex-end' }}>
                  <Sub>Savings rate</Sub>
                  <T size={16} weight="800" num color={left < 0 ? c.red : c.text}>{rate}%</T>
                </View>
              )}
            </View>
            {sav && sav.target != null && sav.target > 0 && (() => {
              const met = sav.saved >= sav.target - 0.5;
              return (
                <View style={{ marginTop: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <T size={13.5} weight="600" color={c.sub}>Saved vs target</T>
                    <T size={13.5} weight="700" num color={met ? c.green : c.text}>{inr(Math.max(0, sav.saved))} of {inr(sav.target)}{met ? '  ✓' : ''}</T>
                  </View>
                  <GrowBar frac={Math.min(1, Math.max(0, sav.saved) / sav.target)} color={met ? c.green : c.purple} />
                </View>
              );
            })()}
          </>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
          <View style={{ flex: 1 }}>
            <Sub>Opening balance</Sub>
            <T size={14.5} weight="700" num>{inr(open)}</T>
          </View>
          <Icon name="arrow-right" size={18} color={c.faint} />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Sub>Closing balance</Sub>
            <T size={14.5} weight="800" num color={close < open - 0.5 ? c.red : c.text}>{inr(close)}</T>
          </View>
        </View>
      </SwapIn>
    </Card>
  );
}

/** Twelve tiny bars, the chosen month highlighted. */
function Spark({ values, month, color }: { values: number[]; month: number | null; color: string }) {
  const { c } = useTheme();
  const max = Math.max(...values, 1);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 20, marginHorizontal: 10 }}>
      {values.map((v, i) => (
        <View key={i} style={{ width: 3, marginHorizontal: 0.5, borderRadius: 1.5, height: Math.max(2, (v / max) * 20),
          backgroundColor: v <= 0 ? c.border : month == null || i === month ? color : color + '55' }} />
      ))}
    </View>
  );
}

/** Categories of one kind, biggest first, for the chosen month or the whole year. */
function CategoryList({ sum, month, kind }: { sum: Summary; month: number | null; kind: Kind }) {
  const { c } = useTheme();
  const [all, setAll] = useState(false);
  const rows = sum.byCat
    .filter((r) => r.type === kind)
    .map((r) => ({ ...r, value: month == null ? r.total : r.months[month] }))
    .filter((r) => r.value > 0.5)
    .sort((a, b) => b.value - a.value);
  const total = rows.reduce((t, r) => t + r.value, 0);
  const noun = kind === 'Expense' ? 'spending' : kind === 'Income' ? 'income' : 'investing';
  if (!rows.length) return <Card><Sub style={{ textAlign: 'center', paddingVertical: 10 }}>No {noun} {month == null ? 'this year' : 'in ' + FULL[month]}.</Sub></Card>;
  const shown = all ? rows : rows.slice(0, 6);
  return (
    <Card pad={6} style={{ paddingHorizontal: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, paddingBottom: 4 }}>
        <Sub>{rows.length} {rows.length === 1 ? 'category' : 'categories'}</Sub>
        <T size={13} weight="800" num>{inr(total)}</T>
      </View>
      {shown.map((r, i) => {
        const col = catStyle(r.name, r.type).color;
        const share = r.value / total;
        return (
          <View key={r.name} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.border }}>
            <CatBadge name={r.name} type={r.type} size={36} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <T size={14} weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>{label(r.name)}</T>
                <T size={12} weight="600" color={c.sub} style={{ marginLeft: 6 }}>{Math.round(share * 100)}%</T>
              </View>
              <View style={{ marginTop: 6 }}><GrowBar frac={share} color={col} height={5} /></View>
            </View>
            <Spark values={r.months} month={month} color={col} />
            <T size={14} weight="700" num style={{ minWidth: 72, textAlign: 'right' }}>{inr(r.value)}</T>
          </View>
        );
      })}
      {rows.length > 6 && (
        <PressableScale onPress={() => setAll((v) => !v)} accessibilityRole="button" style={{ paddingVertical: 12, alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
          <T size={13.5} weight="700" color={c.primary}>{all ? 'Show fewer' : 'Show all ' + rows.length}</T>
        </PressableScale>
      )}
    </Card>
  );
}

export default function SummaryScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  const [year, setYear] = useState(new Date().getFullYear());
  const savings = useMemo(() => savingsByMonth(s.tx, s.mains, s.meta, year), [s.tx, s.mains, s.meta, year]);
  const [month, setMonth] = useState(new Date().getMonth());
  const [scope, setScope] = useState<'month' | 'year'>('month');
  const [kind, setKind] = useState<Kind>('Expense');
  // a past year opens on December, the current year on this month
  useEffect(() => { setMonth(year === new Date().getFullYear() ? new Date().getMonth() : 11); }, [year]);
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);
  const sum = useMemo(
    () =>
      monthlySummary(
        s.tx,
        s.mains,
        year,
        s.startBalance,
        s.startDate
      ),
    [s.tx, s.mains, year, s.startBalance, s.startDate]
  );

  const add = (values: number[]) =>
    values.reduce((total, value) => total + value, 0);

  const inc = add(sum.income);
  const exp = add(sum.expense);
  const inv = add(sum.invest);
  const left = add(sum.leftOver);

  return (
    <Screen title="Stats" scroll={false}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: 120 + insets.bottom,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ marginBottom: 14 }}>
          <Seg
            options={['summary', 'budget'] as const}
            labels={{ summary: 'Summary', budget: 'Budget' }}
            value="summary"
            onChange={(value) => nav.setTab(value)}
          />
        </View>

        <MonthBar year={year} onYear={setYear} years={years} />

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            marginHorizontal: -5,
          }}
        >
          <Tile
            label="Income"
            value={inc}
            color={c.green}
            icon="arrow-bottom-left"
          />
          <Tile
            label="Expenses"
            value={exp}
            color={c.red}
            icon="arrow-top-right"
          />
          <Tile
            label="Invested"
            value={inv}
            color={c.purple}
            icon="chart-line"
          />
          <Tile
            label="Left over"
            value={left}
            color={left < 0 ? c.red : c.primary}
            icon="piggy-bank-outline"
          />
        </View>

        <Card>
          <BarChart
            labels={MONTHS}
            series={[
              { name: 'Income', color: c.green, values: sum.income },
              { name: 'Expenses', color: c.red, values: sum.expense },
              { name: 'Investments', color: c.purple, values: sum.invest },
            ]}
          />
        </Card>

        <SectionTitle title="Month by month" />
        <MonthStrip month={month} onMonth={setMonth} leftOver={sum.leftOver} active={sum.income.map((v, i) => !near0(v) || !near0(sum.expense[i]) || !near0(sum.invest[i]))} />
        <MonthDetail month={month} year={year} sum={sum} onMonth={setMonth} sav={savings[month]} />

        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 10 }}>
          <T size={18} weight="800" style={{ flex: 1 }}>By category</T>
          <Seg<'month' | 'year'> small options={['month', 'year']} labels={{ month: MONTHS[month], year: 'Year ' + year }} value={scope} onChange={setScope}
            colors={{ month: c.primary, year: c.primary }} style={{ width: 170 }} />
        </View>
        <View style={{ marginBottom: 12 }}>
          <Seg options={['Expense', 'Income', 'Investment'] as const} labels={{ Expense: 'Expenses', Income: 'Income', Investment: 'Investments' }}
            colors={{ Expense: c.red, Income: c.green, Investment: c.purple }} value={kind} onChange={setKind} />
        </View>
        <CategoryList key={kind + scope} sum={sum} month={scope === 'month' ? month : null} kind={kind} />
      </ScrollView>
    </Screen>
  );
}

function Tile({
  label: tileLabel,
  value,
  color,
  icon,
}: {
  label: string;
  value: number;
  color: string;
  icon: string;
}) {
  const { c, dark } = useTheme();
  const shadow = useShadow();

  return (
    <View style={{ width: '50%', padding: 5 }}>
      <View
        style={{
          backgroundColor: c.card,
          borderRadius: 18,
          padding: 14,
          borderWidth: dark ? StyleSheet.hairlineWidth : 0,
          borderColor: c.border,
          ...shadow,
        }}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: color + '1F',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 8,
          }}
        >
          <Icon name={icon} size={17} color={color} />
        </View>

        <Sub>{tileLabel}</Sub>
        <T weight="800" size={17} num>
          {value < 0 ? '−' : ''}₹{fmt(Math.abs(value))}
        </T>
      </View>
    </View>
  );
}
