import React, { useState } from 'react';
import { View } from 'react-native';
import { fmtAmt, num, todayYmd } from '../format';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import type { Recurring } from '../types';
import { choose, Btn, Card, CatBadge, confirm, Empty, Icon, Screen, Sub, T, useTheme, FadeIn, stagger, toast, notice } from '../ui';
import { label } from '../catstyle';
import { ensureReminderPermission, parseRemind } from '../reminders';

export default function RecurringScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [editAmount, setEditAmount] = useState<Recurring | null>(null);
  const month = todayYmd().slice(0, 7);
  const remind = parseRemind(s.meta);
  const remindText = (d: number | undefined) => (d == null ? 'Remind: off' : d === 0 ? 'Remind: same day' : d === 1 ? 'Remind: 1 day before' : 'Remind: ' + d + ' days before');
  const setRemind = async (r: Recurring, d: number | null) => {
    const next = { ...remind };
    if (d == null) delete next[String(r.id)]; else next[String(r.id)] = d;
    await s.setMeta('remind', JSON.stringify(next));
    if (d != null && !(await ensureReminderPermission())) notice('Notifications are off', 'Allow notifications for FinTrack in your phone settings, then the reminder will work.');
  };
  const pickRemind = (r: Recurring) => choose('Remind me about ' + r.name, 'A notification at 9 am, on day ' + r.day + ' of each month or before it.', [
    { text: 'Same day', kind: remind[String(r.id)] === 0 ? 'primary' : 'ghost', onPress: () => { void setRemind(r, 0); } },
    { text: '1 day before', kind: remind[String(r.id)] === 1 ? 'primary' : 'ghost', onPress: () => { void setRemind(r, 1); } },
    { text: '2 days before', kind: remind[String(r.id)] === 2 ? 'primary' : 'ghost', onPress: () => { void setRemind(r, 2); } },
    { text: '3 days before', kind: remind[String(r.id)] === 3 ? 'primary' : 'ghost', onPress: () => { void setRemind(r, 3); } },
    { text: 'No reminder', kind: 'ghost', onPress: () => { void setRemind(r, null); } },
  ]);
  const doneThisMonth = (r: Recurring) => s.tx.some((t) => t.date.startsWith(month) && t.main === r.main && t.description === r.description && t.amount === r.amount);
  const addNow = async (r: Recurring) => {
    await s.addTx({ date: todayYmd(), main: r.main, sub: r.sub, description: r.description, amount: r.amount, payment: r.payment, notes: 'Recurring: ' + r.name, share: 0, splitWith: '', repaid: 0, account: r.account, toAccount: r.toAccount });
    toast('Added · ' + r.name);
  };
  return (
    <Screen title="Recurring entries" onBack={nav.pop}>
      {s.recurring.length === 0 && <Card><Empty icon="repeat" title="Nothing recurring yet" text={'When you add an entry, tap "Save as recurring" for salary, rent, SIPs or subscriptions. Then add it here each month in one tap.'} /></Card>}
      {s.recurring.map((r, idx) => {
        const done = doneThisMonth(r);
        return (
          <FadeIn key={r.id} delay={stagger(idx)} y={10} duration={320}><Card pad={16}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <CatBadge name={r.main} type={s.tm.get(r.main)} size={42} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <T weight="700" size={15} numberOfLines={1}>{r.name}</T>
                <Sub numberOfLines={1}>{label(r.main)}{r.sub ? ' · ' + r.sub : ''} · day {r.day}{r.account ? ' · ' + r.account : ''}</Sub>
              </View>
              <T weight="800" size={16} num>₹{fmtAmt(r.amount)}</T>
            </View>
            {done && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, alignSelf: 'flex-start', backgroundColor: c.green + '1F', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Icon name="check-circle" size={13} color={c.green} />
                <T size={12} weight="700" color={c.green} style={{ marginLeft: 4 }}>Added this month</T>
              </View>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 }}>
              <Btn small kind="ghost" icon={remind[String(r.id)] == null ? 'bell-outline' : 'bell-ring'} title={remindText(remind[String(r.id)])} style={{ marginRight: 8, marginBottom: 8 }} onPress={() => pickRemind(r)} />
              <Btn small icon="plus" title={done ? 'Add again today' : 'Add today'} kind={done ? 'ghost' : 'primary'} style={{ marginRight: 8 }} onPress={() => addNow(r)} />
              <Btn small kind="ghost" icon="pencil-outline" title="Amount" style={{ marginRight: 8 }} onPress={() => setEditAmount(r)} />
              <Btn small kind="danger" icon="trash-can-outline" title="Delete" onPress={() => confirm('Delete recurring entry?', r.name, () => s.removeRecurring(r.id))} />
            </View>
          </Card></FadeIn>
        );
      })}
      <PromptModal visible={editAmount != null} title={'New amount - ' + (editAmount?.name ?? '')} keyboard="decimal-pad" initial={editAmount ? String(editAmount.amount) : ''} onCancel={() => setEditAmount(null)}
        onSubmit={async (v) => { const r = editAmount; setEditAmount(null); if (r && num(v) > 0) await s.saveRecurring({ ...r, amount: num(v) }); }} />
    </Screen>
  );
}
