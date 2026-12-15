import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useWindowDimensions } from 'react-native';
import { Carousel } from 'react-native-reanimated-carousel';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { monthlySummary, yearsIn } from '../calc';
import { fmt, MONTHS } from '../format';
import { useStore } from '../store';
import { label } from '../catstyle';
import { useNav } from '../nav';
import {
  BarChart,
  Card,
  Icon,
  MonthBar,
  Screen,
  Seg,
  SectionTitle,
  Sub,
  T,
  useShadow,
  useTheme,
} from '../ui';

interface TRow {
  label: string;
  cells: number[];
  total?: number | null;
  bold?: boolean;
  color?: string;
  head?: boolean;
}

interface MonthCardData {
  month: string;
  monthIndex: number;
}

function MonthCard({
  month,
  monthIndex,
  rows,
}: MonthCardData & { rows: TRow[] }) {
  const { c, dark } = useTheme();
  const shadow = useShadow();

  const monthRows = rows.filter(
    (row) => row.head || row.cells[monthIndex] !== undefined
  );

  return (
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
      <T size={15} weight="800" color={c.text} style={{ marginBottom: 8 }}>
        {month}
      </T>

      <View
      >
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

          const value = row.cells[monthIndex] ?? 0;

          return (
            <View
              key={`${row.label}-${index}`}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 7,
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
      </View>
    </View>
  );
}

function Table({ rows }: { rows: TRow[] }) {
  const { width: windowWidth } = useWindowDimensions();
  const cards = MONTHS.map((month, monthIndex) => ({ month, monthIndex }));
  const [cardHeight, setCardHeight] = useState(0);

  return (
    <Carousel
      style={{
        width: windowWidth - 36,
        height: cardHeight || 1,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'visible',
      }}
      contentContainerStyle={{ overflow: 'visible' }}
      data={cards}
      loop
      layout={{
        type: 'horizontal-stack',
        exitDirection: 'left',
        spacing: 12,
        visibleCount: 3,
      }}
      renderItem={({ item }) => (
        <View
          onLayout={(event) => {
            setCardHeight((height) =>
              Math.max(height, event.nativeEvent.layout.height)
            );
          }}
        >
          <MonthCard
            month={item.month}
            monthIndex={item.monthIndex}
            rows={rows}
          />

        </View>
      )}
    />
  );
}


export default function SummaryScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  const [year, setYear] = useState(new Date().getFullYear());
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

  const overview: TRow[] = [
    { label: 'Income', cells: sum.income, total: inc, color: c.green, bold: true },
    { label: 'Expenses', cells: sum.expense, total: exp, color: c.red, bold: true },
    { label: 'Investments', cells: sum.invest, total: inv, color: c.purple, bold: true },
    { label: 'Left over', cells: sum.leftOver, total: left, bold: true },
    { label: 'Opening balance', cells: sum.opening, total: sum.opening[0] },
    { label: 'Closing balance', cells: sum.closing, total: sum.closing[11], bold: true },
  ];

  const block = (type: string, title: string): TRow[] => {
    const categories = sum.byCat
      .filter((item) => item.type === type)
      .sort((a, b) => b.total - a.total);

    return categories.length
      ? [
          { label: title, cells: [], head: true },
          ...categories.map((item) => ({
            label: label(item.name),
            cells: item.months,
            total: item.total,
          })),
        ]
      : [];
  };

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
        <Sub style={{ marginBottom: 10 }}>
          Opening balance = starting balance (Accounts) + everything earned
          minus spent and invested before that month. Swipe through the cards
          for each month.
        </Sub>
        <Table rows={overview} />

        <View style={{ height: 18 }} />

        <SectionTitle title="By category" />
        <Table
          rows={[
            ...block('Income', 'Income'),
            ...block('Expense', 'Expenses'),
            ...block('Investment', 'Investments'),
          ]}
        />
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
