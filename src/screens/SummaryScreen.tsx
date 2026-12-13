import React, { useMemo, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { monthlySummary, yearsIn } from '../calc';
import { fmt, MONTHS } from '../format';
import { useStore } from '../store';
import { label } from '../catstyle';
import { useNav } from '../nav';
import { BarChart, Card, Icon, MonthBar, Screen, Seg, SectionTitle, Sub, T, useShadow, useTheme } from '../ui';

interface TRow { label: string; cells: number[]; total?: number | null; bold?: boolean; color?: string; head?: boolean }
const LW = 150, CW = 76, TW = 96;

// function Table({ rows }: { rows: TRow[] }) {
//   const { c, dark } = useTheme();
//   const shadow = useShadow();
//   return (
//     <View style={{ backgroundColor: c.card, borderRadius: 20, overflow: 'hidden', borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.border, ...shadow }}>
//       <ScrollView horizontal showsHorizontalScrollIndicator={false}>
//         <View>
//           <View style={{ flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
//             <T size={11.5} weight="800" color={c.sub} style={{ width: LW, paddingHorizontal: 14, paddingVertical: 10 }}> </T>
//             {MONTHS.map((m) => <T key={m} size={11.5} weight="800" color={c.sub} style={{ width: CW, paddingHorizontal: 8, paddingVertical: 10, textAlign: 'right', textTransform: 'uppercase' }}>{m}</T>)}
//             <T size={11.5} weight="800" color={c.text} style={{ width: TW, paddingHorizontal: 12, paddingVertical: 10, textAlign: 'right', textTransform: 'uppercase' }}>Year</T>
//           </View>
//           {rows.map((r, i) => (
//             <View key={r.label + i} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: r.head ? c.input : 'transparent', borderBottomWidth: i === rows.length - 1 ? 0 : StyleSheet.hairlineWidth, borderColor: c.border }}>
//               <T weight={r.bold || r.head ? '800' : '500'} size={r.head ? 11.5 : 13} numberOfLines={1} color={r.head ? c.sub : r.color} style={{ width: LW, paddingHorizontal: 14, paddingVertical: r.head ? 7 : 10, textTransform: r.head ? 'uppercase' : 'none', letterSpacing: r.head ? 0.6 : 0 }}>{r.label}</T>
//               {r.head ? null : r.cells.map((v, k) => <T key={k} weight={r.bold ? '700' : '400'} num color={Math.abs(v) < 0.5 ? c.faint : r.color ?? (v < 0 ? c.red : c.text)} size={12.5} style={{ width: CW, paddingHorizontal: 8, textAlign: 'right' }}>{Math.abs(v) < 0.5 ? '–' : fmt(v)}</T>)}
//               {r.head ? <View style={{ width: CW * 12 + TW }} /> : <T weight="800" num size={12.5} color={r.color ?? c.text} style={{ width: TW, paddingHorizontal: 12, textAlign: 'right' }}>{r.total == null ? '' : fmt(r.total)}</T>}
//             </View>
//           ))}
//         </View>
//       </ScrollView>
//     </View>
//   );
// }
function Table({ rows }: { rows: TRow[] }) {
  const { c, dark } = useTheme();
  const shadow = useShadow();
  const { width } = useWindowDimensions();
  const scrollX = useRef(new Animated.Value(0)).current;

  const cardWidth = width - 52;
  const gap = 12;
  const snapInterval = cardWidth + gap;

  return (
    <Animated.ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={snapInterval}
      decelerationRate="fast"
      contentContainerStyle={{ paddingHorizontal: 2, paddingBottom: 4 }}
      onScroll={Animated.event(
        [{ nativeEvent: { contentOffset: { x: scrollX } } }],
        { useNativeDriver: true }
      )}
      scrollEventThrottle={16}
    >
      {MONTHS.map((month, monthIndex) => {
        const inputRange = [
          (monthIndex - 1) * snapInterval,
          monthIndex * snapInterval,
          (monthIndex + 1) * snapInterval,
        ];

        const scale = scrollX.interpolate({
          inputRange,
          outputRange: [0.96, 1, 0.96],
          extrapolate: 'clamp',
        });

        const opacity = scrollX.interpolate({
          inputRange,
          outputRange: [0.72, 1, 0.72],
          extrapolate: 'clamp',
        });

        const monthRows = rows.filter(
          (row) => row.head || row.cells[monthIndex] !== undefined
        );

        return (
          <Animated.View
            key={month}
            style={{
              width: cardWidth,
              marginRight: gap,
              opacity,
              transform: [{ scale }],
              backgroundColor: c.card,
              borderRadius: 18,
              padding: 16,
              borderWidth: dark ? StyleSheet.hairlineWidth : 0,
              borderColor: c.border,
              ...shadow,
            }}
          >
            <T size={16} weight="800" color={c.text} style={{ marginBottom: 10 }}>
              {month}
            </T>

            {monthRows.map((row, index) => {
              if (row.head) {
                return (
                  <T
                    key={`${row.label}-${index}`}
                    size={11.5}
                    weight="800"
                    color={c.sub}
                    style={{
                      marginTop: 10,
                      marginBottom: 4,
                      textTransform: 'uppercase',
                      letterSpacing: 0.6,
                    }}
                  >
                    {row.label}
                  </T>
                );
              }

              const value = row.cells[monthIndex];

              return (
                <View
                  key={`${row.label}-${index}`}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: 8,
                    borderBottomWidth:
                      index === monthRows.length - 1
                        ? 0
                        : StyleSheet.hairlineWidth,
                    borderColor: c.border,
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <T
                      size={13}
                      weight={row.bold ? '700' : '500'}
                      color={row.color ?? c.text}
                      numberOfLines={1}
                    >
                      {row.label}
                    </T>

                    {row.total != null && <Sub>Year: {fmt(row.total)}</Sub>}
                  </View>

                  <T
                    size={13}
                    weight={row.bold ? '700' : '500'}
                    num
                    color={
                      Math.abs(value) < 0.5
                        ? c.faint
                        : row.color ?? (value < 0 ? c.red : c.text)
                    }
                  >
                    {Math.abs(value) < 0.5 ? '–' : fmt(value)}
                  </T>
                </View>
              );
            })}
          </Animated.View>
        );
      })}
    </Animated.ScrollView>
  );
}



export default function SummaryScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [year, setYear] = useState(new Date().getFullYear());
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);
  const sum = useMemo(() => monthlySummary(s.tx, s.mains, year, s.startBalance, s.startDate), [s.tx, s.mains, year, s.startBalance, s.startDate]);
  const add = (a: number[]) => a.reduce((x, v) => x + v, 0);
  const inc = add(sum.income), exp = add(sum.expense), inv = add(sum.invest), left = add(sum.leftOver);
  const overview: TRow[] = [
    { label: 'Income', cells: sum.income, total: inc, color: c.green, bold: true },
    { label: 'Expenses', cells: sum.expense, total: exp, color: c.red, bold: true },
    { label: 'Investments', cells: sum.invest, total: inv, color: c.purple, bold: true },
    { label: 'Left over', cells: sum.leftOver, total: left, bold: true },
    { label: 'Opening balance', cells: sum.opening, total: sum.opening[0] },
    { label: 'Closing balance', cells: sum.closing, total: sum.closing[11], bold: true },
  ];
  const block = (type: string, title: string): TRow[] => {
    const cats = sum.byCat.filter((x) => x.type === type).sort((a, b) => b.total - a.total);
    return cats.length ? [{ label: title, cells: [], head: true }, ...cats.map((x) => ({ label: label(x.name), cells: x.months, total: x.total }))] : [];
  };
  return (
    <Screen title="Stats" scroll={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 120 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View style={{ marginBottom: 14 }}><Seg options={['summary', 'budget'] as const} labels={{ summary: 'Summary', budget: 'Budget' }} value="summary" onChange={(v) => nav.setTab(v)} /></View>
        <MonthBar year={year} onYear={setYear} years={years} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 }}>
          <Tile label="Income" value={inc} color={c.green} icon="arrow-bottom-left" />
          <Tile label="Expenses" value={exp} color={c.red} icon="arrow-top-right" />
          <Tile label="Invested" value={inv} color={c.purple} icon="chart-line" />
          <Tile label="Left over" value={left} color={left < 0 ? c.red : c.primary} icon="piggy-bank-outline" />
        </View>
        <Card>
          <BarChart labels={MONTHS} series={[
            { name: 'Income', color: c.green, values: sum.income },
            { name: 'Expenses', color: c.red, values: sum.expense },
            { name: 'Investments', color: c.purple, values: sum.invest },
          ]} />
        </Card>
        <SectionTitle title="Month by month" />
        <Sub style={{ marginBottom: 10 }}>Opening balance = starting balance (Accounts) + everything earned minus spent and invested before that month. Swipe through the cards to compare months.</Sub>
        <Table rows={overview} />
        <View style={{ height: 18 }} />
        <SectionTitle title="By category" />
        <Table rows={[...block('Income', 'Income'), ...block('Expense', 'Expenses'), ...block('Investment', 'Investments')]} />
      </ScrollView>
    </Screen>
  );
}

function Tile({ label: lab, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  const { c, dark } = useTheme();
  const shadow = useShadow();
  return (
    <View style={{ width: '50%', padding: 5 }}>
      <View style={{ backgroundColor: c.card, borderRadius: 18, padding: 14, borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.border, ...shadow }}>
        <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: color + '1F', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}><Icon name={icon} size={17} color={color} /></View>
        <Sub>{lab}</Sub>
        <T weight="800" size={17} num>{value < 0 ? '−' : ''}₹{fmt(Math.abs(value))}</T>
      </View>
    </View>
  );
}
