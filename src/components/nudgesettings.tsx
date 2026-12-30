import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { todayYmd } from '../format';
import { ensureReminderPermission, MAX_NUDGES, nudgeDays, nudgeTimes, planReminders } from '../reminders';
import { useStore } from '../store';
import { Badge, Btn, Card, Chip, notice, Row, Seg, Sub, T, Toggle, useTheme } from '../ui';
import { NumberWheel } from './numberwheel';
import { Sheet } from './sheet';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // shown Monday first

/** "21:05" -> "9:05 PM" */
const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };

/** Settings: the "Log today's spending?" reminder. Up to four times a day, on chosen weekdays, with or without the skip rule. */
export function NudgeSettings({ children }: { children?: React.ReactNode }) {
  const s = useStore();
  const { c } = useTheme();
  const on = s.meta.nudge === '1';
  const times = nudgeTimes(s.meta), days = nudgeDays(s.meta);
  const skip = s.meta.nudgeAlways !== '1';
  const [editing, setEditing] = useState<string | null>(null); // a time, or 'new'

  const toggle = async (v: boolean) => {
    await s.setMeta('nudge', v ? '1' : '0');
    if (v && !(await ensureReminderPermission())) notice('Notifications are off', 'Allow notifications for FinTrack in your phone settings, then the reminder will work.');
  };
  const saveTime = (t: string) => {
    const rest = times.filter((x) => x !== editing);
    setEditing(null);
    void s.setMeta('nudgeTimes', [...new Set([...rest, t])].sort().join(','));
  };
  const removeTime = () => { const rest = times.filter((x) => x !== editing); setEditing(null); void s.setMeta('nudgeTimes', rest.join(',')); };
  const flipDay = (d: number) => {
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort();
    if (next.length) void s.setMeta('nudgeDays', next.join('')); // the last day stays on: the switch above turns it all off
  };

  const now = new Date(), today = todayYmd();
  const next = on ? planReminders({ recurring: [], meta: { ...s.meta, backupRemind: '0' }, doneIds: [], hasEntryToday: s.tx.some((t) => t.date === today), now })[0] : undefined;
  const nextDay = next && Math.round((new Date(next.at.getFullYear(), next.at.getMonth(), next.at.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  const nextText = next && (nextDay === 0 ? 'today' : nextDay === 1 ? 'tomorrow' : DAY_NAMES[next.at.getDay()]) + ', ' + clock(String(next.at.getHours()).padStart(2, '0') + ':' + String(next.at.getMinutes()).padStart(2, '0'));

  return (
    <Card pad={6} style={{ paddingHorizontal: 14 }}>
      <Row last={on} left={<Badge icon="bell-badge-outline" color="#E8590C" size={38} />} title="Daily log reminder" sub={nextText ? 'Next: ' + nextText : '“Log today’s spending?” with a reply box'}
        right={<Toggle value={on} onValueChange={toggle} />} />
      {on && (
        <View style={{ paddingBottom: 12 }}>
          <Sub style={{ marginBottom: 8 }}>Times (tap one to change it)</Sub>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {times.map((t) => <Chip key={t} icon="clock-outline" label={clock(t)} active onPress={() => setEditing(t)} />)}
            {times.length < MAX_NUDGES && <Chip icon="plus" label="Add time" onPress={() => setEditing('new')} />}
          </View>
          <Sub style={{ marginTop: 6, marginBottom: 8 }}>Days</Sub>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {WEEK.map((d) => {
              const sel = days.includes(d);
              return (
                <Pressable key={d} onPress={() => flipDay(d)} hitSlop={4} accessibilityRole="checkbox" accessibilityState={{ checked: sel }} accessibilityLabel={DAY_NAMES[d]}
                  style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? c.primary : c.input }}>
                  <T size={14} weight="700" color={sel ? c.onPrimary : c.sub}>{DAY_NAMES[d][0]}</T>
                </Pressable>
              );
            })}
          </View>
          <Row last title="Skip if I’ve already logged" sub={skip ? 'Quiet for the day after an entry' : 'Reminds you even after an entry'}
            right={<Toggle value={skip} onValueChange={(v) => { void s.setMeta('nudgeAlways', v ? '0' : '1'); }} />} />
        </View>
      )}
      {children}
      <TimeSheet open={editing != null} value={editing && editing !== 'new' ? editing : '13:00'} isNew={editing === 'new'} onSave={saveTime} onRemove={editing !== 'new' && times.length > 1 ? removeTime : undefined} onClose={() => setEditing(null)} />
    </Card>
  );
}

function TimeSheet({ open, value, isNew, onSave, onRemove, onClose }: { open: boolean; value: string; isNew: boolean; onSave: (t: string) => void; onRemove?: () => void; onClose: () => void }) {
  const [h, setH] = useState(9);
  const [m5, setM5] = useState(0); // minutes / 5
  const [half, setHalf] = useState<'AM' | 'PM'>('PM');
  const [shown, setShown] = useState(0); // new key each time it opens, so the wheels start on the right numbers
  useEffect(() => {
    if (!open) return;
    const [hh, mm] = value.split(':').map(Number);
    setH(hh % 12 || 12); setM5(Math.round(mm / 5) % 12); setHalf(hh < 12 ? 'AM' : 'PM'); setShown((n) => n + 1);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const out = String((h % 12) + (half === 'PM' ? 12 : 0)).padStart(2, '0') + ':' + String(m5 * 5).padStart(2, '0');
  return (
    <Sheet visible={open} title={isNew ? 'Add a reminder time' : 'Change reminder time'} onClose={onClose}>
      <View key={shown} style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          <NumberWheel value={h} min={1} max={12} unit="" width={90} label={'Hour ' + h} onChange={setH} onLive={setH} />
          <View style={{ width: 14 }} />
          <NumberWheel value={m5} min={0} max={11} unit="" width={90} label={'Minutes ' + m5 * 5} format={(n) => String(n * 5).padStart(2, '0')} onChange={setM5} onLive={setM5} />
        </View>
        <Seg options={['AM', 'PM'] as const} value={half} onChange={setHalf} style={{ marginTop: 14 }} />
        <Btn title={'Remind me at ' + clock(out)} onPress={() => onSave(out)} style={{ marginTop: 16 }} />
        {onRemove && <Btn kind="danger" title="Remove this time" onPress={onRemove} style={{ marginTop: 10 }} />}
      </View>
    </Sheet>
  );
}
