import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { accountBalancesAt, type MonthBalance } from '../calc';
import { fmt } from '../format';
import { useStore } from '../store';
import { animateLayout, Card, Chevron, MONTHS_LONG, T, useTheme } from '../ui';

const rupee = (n: number) => (n < 0 ? '−' : '') + '₹' + fmt(Math.abs(n));
const monthTitle = (key: string) => MONTHS_LONG[Number(key.slice(5, 7)) - 1] + ' ' + key.slice(0, 4);

/** Each account's balance at the end of the month. Only worked out while it is open. */
function Accounts({ monthKey, light }: { monthKey: string; light?: boolean }) {
  const s = useStore();
  const { c } = useTheme();
  const rows = useMemo(() => accountBalancesAt(s.tx, s.accounts, s.mains, monthKey), [s.tx, s.accounts, s.mains, monthKey]);
  const dim = light ? 'rgba(255,255,255,0.8)' : c.sub;
  const fg = light ? '#FFFFFF' : c.text;
  return (
    <View style={{ marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: light ? 'rgba(255,255,255,0.25)' : c.border }}>
      {rows.map((r) => (
        <View key={r.name} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
          <T size={13} color={dim}>{r.name}</T>
          <T size={13} weight="700" color={fg} num>{rupee(r.balance)}</T>
        </View>
      ))}
    </View>
  );
}

/** Month view: opening to closing balance with income, spent and invested between them. Tap for each account. */
export function BalanceStrip({ row }: { row: MonthBalance }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const box = (label: string, value: string, color?: string) => (
    <View style={{ flex: 1, backgroundColor: c.input, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 }}>
      <T size={11.5} color={c.sub}>{label}</T>
      <T size={13.5} weight="700" color={color} num style={{ marginTop: 2 }}>{value}</T>
    </View>
  );
  return (
    <Pressable onPress={() => { animateLayout(); setOpen(!open); }} accessibilityRole="button" accessibilityLabel={'Balance for ' + monthTitle(row.key) + ', tap for accounts'}>
      <Card pad={14} style={{ marginBottom: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <T size={11.5} color={c.sub}>Opening</T>
            <T size={17} weight="800" num>{rupee(row.opening)}</T>
          </View>
          <T size={18} color={c.faint}>→</T>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <T size={11.5} color={c.sub}>Closing balance</T>
            <T size={17} weight="800" num>{rupee(row.closing)}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 12, gap: 8 }}>
          {box('Received', '+' + rupee(row.income), c.green)}
          {box('Paid out', '−' + rupee(row.expense), c.red)}
          {box('Invested', rupee(row.invest))}
        </View>
        {Math.abs(row.transfers) >= 0.5 && (
          <T size={12} color={c.sub} style={{ marginTop: 8 }}>{row.transfers < 0 ? 'Lent or moved out of your accounts' : 'Received or moved into your accounts'}: {rupee(row.transfers)}</T>
        )}
        {open && <Accounts monthKey={row.key} />}
        <View style={{ alignItems: 'center', marginTop: 6 }}><Chevron open={open} size={18} color={c.faint} /></View>
      </Card>
    </Pressable>
  );
}

/** Year / All view: a header above each month showing how much money you had at its end. Tap for each account. */
export function MonthHeader({ row }: { row: MonthBalance }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const change = row.change;
  return (
    <Pressable onPress={() => { animateLayout(); setOpen(!open); }} accessibilityRole="button" accessibilityLabel={monthTitle(row.key) + ' closing balance ' + rupee(row.closing)}
      style={{ marginHorizontal: 18, marginTop: 16, backgroundColor: c.primary, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <T size={15} weight="800" color="#FFFFFF">{monthTitle(row.key)}</T>
          <T size={11.5} color="rgba(255,255,255,0.85)" style={{ marginTop: 2 }}>Opening {rupee(row.opening)}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T size={16} weight="800" color="#FFFFFF" num>{rupee(row.closing)}</T>
          <T size={11.5} color="rgba(255,255,255,0.9)" style={{ marginTop: 2 }}>{(change >= 0 ? '+' : '−') + '₹' + fmt(Math.abs(change)) + ' this month'}</T>
        </View>
      </View>
      {open && <Accounts monthKey={row.key} light />}
    </Pressable>
  );
}
