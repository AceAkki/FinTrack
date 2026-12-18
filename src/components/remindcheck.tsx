import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useNav } from '../nav';
import { useStore } from '../store';
import { Badge, Btn, Card, Icon, Row, Sub, T, useTheme } from '../ui';
import { fixBattery, fixExactAlarms, fixNotifications, remindersOn, useReminderHealth } from '../remindhealth';
import { todayYmd } from '../format';
import { FadeIn } from './anim';

/** Settings card: the three things Android needs for reminders to arrive on time, each with a fix button. */
export function RemindCheck() {
  const s = useStore();
  const { c } = useTheme();
  const [h, recheck] = useReminderHealth(Platform.OS === 'android');
  if (Platform.OS !== 'android' || !h) return null;
  const items = [
    { ok: h.notif, icon: 'bell-outline' as const, title: 'Notifications', okText: 'Allowed', badText: 'Off: reminders cannot show', fix: fixNotifications, fixText: 'Allow' },
    { ok: h.exact, icon: 'alarm' as const, title: 'Alarms & reminders', okText: 'Allowed: reminders come at the set time', badText: 'Off: reminders can come late', fix: fixExactAlarms, fixText: 'Open' },
    { ok: h.battery, icon: 'battery-heart-variant' as const, title: 'Battery use', okText: 'Unrestricted', badText: 'Optimised: the phone can hold reminders back. Set Battery to Unrestricted', fix: fixBattery, fixText: 'Open' },
  ];
  return (
    <Card pad={6} style={{ paddingHorizontal: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingBottom: 4 }}>
        <T weight="800" size={15} style={{ flex: 1 }}>Reminders on time</T>
        <Icon name={h.ok ? 'check-circle' : 'alert-circle'} size={20} color={h.ok ? c.green : c.amber} />
      </View>
      {items.map((it, i) => (
        <Row key={it.title} last={i === items.length - 1}
          left={<Badge icon={it.icon} color={it.ok ? c.green : c.amber} size={36} />}
          title={it.title}
          sub={<Sub style={{ color: it.ok ? c.sub : c.amber }}>{it.ok ? it.okText : it.badText}</Sub>}
          right={it.ok ? <Icon name="check" size={20} color={c.green} /> : <Btn small title={it.fixText} onPress={async () => { await it.fix(); recheck(); }} />} />
      ))}
      <Sub style={{ paddingBottom: 12 }}>{remindersOn(s.meta) ? 'Some phones (Xiaomi, Oppo, Vivo, Realme, OnePlus) also need Autostart turned on for FinTrack in their own settings.' : 'No reminders are on yet. Turn on the daily nudge above, or bill reminders under More → Recurring.'}</Sub>
    </Card>
  );
}

/** Home: shown only when a reminder is on and something would stop it arriving on time. "Later" hides it for the day. */
export function RemindBanner() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const on = Platform.OS === 'android' && remindersOn(s.meta);
  const [h] = useReminderHealth(on);
  const [hidden, setHidden] = useState(false);
  const today = todayYmd();
  if (!on || !h || h.ok || hidden || s.meta.remindSnooze === today) return null;
  const what = !h.notif ? 'Notifications are off for FinTrack' : !h.exact ? '"Alarms & reminders" is off for FinTrack' : 'Battery saving can delay reminders';
  return (
    <FadeIn y={8} duration={300} style={{ paddingHorizontal: 18, paddingTop: 6 }}>
      <Card pad={14} style={{ marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Badge icon="bell-alert-outline" color={c.amber} size={40} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <T weight="800" size={14.5}>Reminders may come late</T>
            <Sub>{what}</Sub>
          </View>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          <Btn small icon="wrench-outline" title="Fix" onPress={() => nav.push({ name: 'settings' })} style={{ marginRight: 8 }} />
          <Btn small kind="ghost" title="Later" onPress={() => { setHidden(true); void s.setMeta('remindSnooze', today); }} />
        </View>
      </Card>
    </FadeIn>
  );
}
