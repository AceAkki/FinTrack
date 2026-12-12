import React from 'react';
import { View } from 'react-native';
import { checkTx, myAmount, owed } from './calc';
import { fmtAmt, MONTHS, parseYmd, todayYmd, ymd } from './format';
import { useStore } from './store';
import type { Tx } from './types';
import { CatBadge, Icon, label, Money, Row, Sub, T, useTheme } from './ui';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Today", "Yesterday", "Monday, 7 Dec" or "Mon, 7 Dec 2025" for older years. */
export function dayLabel(date: string): string {
  const today = todayYmd();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (date === today) return 'Today';
  if (date === ymd(y)) return 'Yesterday';
  const d = parseYmd(date);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return (sameYear ? DAYS[d.getDay()] : DAYS[d.getDay()].slice(0, 3)) + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (sameYear ? '' : ' ' + d.getFullYear());
}

/** Section header for one day: label on the left, the day's net (income − expenses, own share) on the right. */
export function DayHeader({ date, items }: { date: string; items: Tx[] }) {
  const s = useStore();
  const { c } = useTheme();
  let net = 0;
  for (const t of items) { const ty = s.tm.get(t.main); if (ty === 'Income') net += myAmount(t); else if (ty === 'Expense') net -= myAmount(t); }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 18, paddingBottom: 8, paddingHorizontal: 4 }}>
      <T weight="800" size={14} style={{ flex: 1 }}>{dayLabel(date)}</T>
      {Math.abs(net) >= 0.005 && <T weight="700" size={13} num color={net > 0 ? c.green : c.sub}>{net > 0 ? '+' : '−'}₹{fmtAmt(Math.abs(net))}</T>}
    </View>
  );
}

/** One entry: category badge, what it was, category › sub · account, signed amount (and own share when split). */
export function TxRow({ t, onPress, onLongPress, last, showDate }: { t: Tx; onPress?: () => void; onLongPress?: () => void; last?: boolean; showDate?: boolean }) {
  const s = useStore();
  const { c } = useTheme();
  const ty = s.tm.get(t.main);
  const issue = checkTx(t, s.mains, s.accounts);
  const owedNow = owed(t, s.tm);
  const title = t.description || t.sub || label(t.main);
  const where = ty === 'Transfer' ? (t.account || 'Outside') + ' → ' + (t.toAccount || 'Outside') : t.account || s.defaultAccount;
  const meta = [showDate ? dayLabel(t.date) : '', label(t.main) + (t.sub && t.sub !== title ? ' · ' + t.sub : ''), where].filter(Boolean).join('  ·  ');
  return (
    <Row
      onPress={onPress}
      onLongPress={onLongPress}
      last={last}
      left={<CatBadge name={t.main} type={ty} size={44} />}
      title={title}
      sub={
        <View>
          <Sub numberOfLines={1} style={{ marginTop: 2 }}>{meta}</Sub>
          {issue !== '' && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
              <Icon name="alert-circle" size={13} color={c.amber} />
              <Sub style={{ color: c.amber, marginLeft: 4, fontWeight: '600' }}>{issue}</Sub>
            </View>
          )}
        </View>
      }
      right={
        <View style={{ alignItems: 'flex-end' }}>
          <Money value={t.amount} size={15.5} signed={ty === 'Income' ? 'in' : ty === 'Transfer' ? undefined : 'out'} color={ty === 'Transfer' ? c.sub : ty === 'Investment' ? c.purple : undefined} />
          {t.share > 0 && <Sub style={{ marginTop: 2 }}>yours ₹{fmtAmt(myAmount(t))}</Sub>}
          {Math.abs(owedNow) >= 0.005 && <Sub style={{ marginTop: 2, color: c.amber, fontWeight: '700' }}>{owedNow > 0 ? 'owed ₹' : 'back ₹'}{fmtAmt(Math.abs(owedNow))}</Sub>}
        </View>
      }
    />
  );
}
