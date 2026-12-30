import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useStore } from '../store';
import { Badge, Btn, Card, Icon, Row, Sub, T, useTheme } from '../ui';
import { fixBattery, fixExactAlarms, fixNotifications, remindersOn, useReminderHealth, type RemindHealth } from '../remindhealth';
import { todayYmd } from '../format';
import { DialogFrame } from './dialog';
import type { IconName } from '../catstyle';

interface Check { ok: boolean; icon: IconName; title: string; okText: string; badText: string; fix: () => Promise<void>; fixText: string }
const checks = (h: RemindHealth): Check[] => [
  { ok: h.notif, icon: 'bell-outline', title: 'Notifications', okText: 'Allowed', badText: 'Off: reminders cannot show', fix: fixNotifications, fixText: 'Allow' },
  { ok: h.exact, icon: 'alarm', title: 'Alarms & reminders', okText: 'Allowed: reminders come at the set time', badText: 'Off: reminders can come late', fix: fixExactAlarms, fixText: 'Open' },
  { ok: h.battery, icon: 'battery-heart-variant', title: 'Battery use', okText: 'Unrestricted', badText: 'Optimised: the phone can hold reminders back. Set Battery to Unrestricted', fix: fixBattery, fixText: 'Open' },
];

function CheckRows({ items, recheck }: { items: Check[]; recheck: () => void }) {
  const { c } = useTheme();
  return (
    <>
      {items.map((it, i) => (
        <Row key={it.title} last={i === items.length - 1}
          left={<Badge icon={it.icon} color={it.ok ? c.green : c.amber} size={36} />}
          title={it.title}
          sub={<Sub style={{ color: it.ok ? c.sub : c.amber }}>{it.ok ? it.okText : it.badText}</Sub>}
          right={it.ok ? <Icon name="check" size={20} color={c.green} /> : <Btn small title={it.fixText} onPress={async () => { await it.fix(); recheck(); }} />} />
      ))}
    </>
  );
}

/** Settings card: the three things Android needs for reminders to arrive on time, each with a fix button. */
export function RemindCheck() {
  const s = useStore();
  const { c } = useTheme();
  const [h, recheck] = useReminderHealth(Platform.OS === 'android');
  if (Platform.OS !== 'android' || !h) return null;
  const items = checks(h);
  return (
    <Card pad={6} style={{ paddingHorizontal: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingBottom: 4 }}>
        <T weight="800" size={15} style={{ flex: 1 }}>Reminders on time</T>
        <Icon name={h.ok ? 'check-circle' : 'alert-circle'} size={20} color={h.ok ? c.green : c.amber} />
      </View>
      <CheckRows items={items} recheck={recheck} />
      <Sub style={{ paddingBottom: 12 }}>{remindersOn(s.meta) ? 'Some phones (Xiaomi, Oppo, Vivo, Realme, OnePlus) also need Autostart turned on for FinTrack in their own settings.' : 'No reminders are on yet. Turn on the daily log reminder above, or bill reminders under More → Recurring.'}</Sub>
    </Card>
  );
}

const SNOOZE_DAYS = 7;
const dayNo = (d: string) => Math.round(Date.parse(d + 'T00:00:00Z') / 86400000);

/**
 * Popup for a phone that is likely to miss reminders: a reminder is on, and at least two of the three settings are off.
 * With only one off it stays quiet (Settings still shows it). Once open it stays until everything is fixed or it is
 * closed, so the user can fix one, come back and fix the next. "Not now" keeps it away for a week.
 */
export function RemindPopup({ active }: { active: boolean }) {
  const s = useStore();
  const { c } = useTheme();
  const on = remindersOn(s.meta);
  const [h, recheck] = useReminderHealth(on);
  const [open, setOpen] = useState(false);
  const closed = useRef(false);
  const items = h ? checks(h) : [];
  const off = items.filter((i) => !i.ok).length;
  const last = s.meta.remindSnooze;
  const snoozed = !!last && dayNo(todayYmd()) - dayNo(last) < SNOOZE_DAYS;
  useEffect(() => {
    if (!h) return;
    if (!on || off === 0) setOpen(false);
    else if (active && off >= 2 && !snoozed && !closed.current) setOpen(true);
  }, [h, on, off, active, snoozed]);
  const close = () => { closed.current = true; setOpen(false); void s.setMeta('remindSnooze', todayYmd()); };
  return (
    <DialogFrame visible={open && active} onClose={close}>
      <View style={{ alignItems: 'center', marginBottom: 12 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.amber + '1F', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="bell-alert-outline" size={32} color={c.amber} />
        </View>
      </View>
      <T weight="800" size={18.5} style={{ textAlign: 'center' }}>Your reminders may not arrive</T>
      <Sub style={{ textAlign: 'center', marginTop: 6, marginBottom: 8 }}>{off === 1 ? 'One phone setting is' : (off === 3 ? 'Three' : 'Two') + ' phone settings are'} still holding FinTrack back.</Sub>
      <CheckRows items={items} recheck={recheck} />
      <Btn kind="ghost" title="Not now" onPress={close} style={{ marginTop: 12 }} />
    </DialogFrame>
  );
}
