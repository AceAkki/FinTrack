import React, { useState } from 'react';
import { View } from 'react-native';
import { fmtAmt, num, todayYmd } from '../format';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import type { Recurring } from '../types';
import { Btn, Card, confirm, Screen, Sub, T, useTheme } from '../ui';

export default function RecurringScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [editAmount, setEditAmount] = useState<Recurring | null>(null);
  const month = todayYmd().slice(0, 7);
  const doneThisMonth = (r: Recurring) => s.tx.some((t) => t.date.startsWith(month) && t.main === r.main && t.description === r.description && t.amount === r.amount);
  const addNow = async (r: Recurring) => {
    await s.addTx({ date: todayYmd(), main: r.main, sub: r.sub, description: r.description, amount: r.amount, payment: r.payment, notes: 'Recurring: ' + r.name, share: 0, splitWith: '', repaid: 0, account: r.account, toAccount: r.toAccount });
  };
  return (
    <Screen title="Recurring entries" onBack={nav.pop}>
      {s.recurring.length === 0 && <Sub>None yet. When adding an entry, tap "Save as recurring entry" (for salary, rent, SIP, subscriptions...).</Sub>}
      {s.recurring.map((r) => {
        const done = doneThisMonth(r);
        return (
          <Card key={r.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T bold style={{ flexShrink: 1 }}>{r.name}</T>
              <T bold>{fmtAmt(r.amount)}</T>
            </View>
            <Sub>{r.main}{r.sub ? ' › ' + r.sub : ''} · around day {r.day}{r.account ? ' · ' + r.account : ''}</Sub>
            {done && <Sub style={{ color: c.green, marginTop: 4 }}>Already added this month</Sub>}
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              <Btn small title={done ? 'Add again today' : 'Add today'} kind={done ? 'ghost' : 'primary'} style={{ marginRight: 8 }} onPress={() => addNow(r)} />
              <Btn small kind="ghost" title="Change amount" style={{ marginRight: 8 }} onPress={() => setEditAmount(r)} />
              <Btn small kind="danger" title="Delete" onPress={() => confirm('Delete recurring entry?', r.name, () => s.removeRecurring(r.id))} />
            </View>
          </Card>
        );
      })}
      <PromptModal visible={editAmount != null} title={'New amount - ' + (editAmount?.name ?? '')} keyboard="decimal-pad" initial={editAmount ? String(editAmount.amount) : ''} onCancel={() => setEditAmount(null)}
        onSubmit={async (v) => { const r = editAmount; setEditAmount(null); if (r && num(v) > 0) await s.saveRecurring({ ...r, amount: num(v) }); }} />
    </Screen>
  );
}
