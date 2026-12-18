// Whether the phone will actually deliver reminders on time, and buttons to fix what is off.
// Android needs three things: notifications allowed, "Alarms & reminders" allowed (exact timing, Android 12+),
// and battery use for FinTrack set to Unrestricted (otherwise the phone can hold reminders back while idle).
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { ensureReminderPermission } from './reminders';

export interface RemindHealth {
  notif: boolean;
  exact: boolean;
  battery: boolean; // true = not restricted by battery saving
  ok: boolean;
}
const ALL_OK: RemindHealth = { notif: true, exact: true, battery: true, ok: true };

export async function reminderHealth(): Promise<RemindHealth> {
  if (Platform.OS !== 'android') return ALL_OK;
  let notif = true, exact = true, battery = true;
  try {
    const N = await import('expo-notifications');
    notif = (await N.getPermissionsAsync()).granted;
    if (N.getExactAlarmPermissionsAsync) exact = (await N.getExactAlarmPermissionsAsync()).granted;
  } catch { /* leave as allowed */ }
  try {
    const B = await import('expo-battery');
    battery = !(await B.isBatteryOptimizationEnabledAsync());
  } catch { /* leave as allowed */ }
  return { notif, exact, battery, ok: notif && exact && battery };
}

/** Asks for notifications; if Android will not ask again, opens FinTrack's settings page instead. */
export async function fixNotifications(): Promise<void> {
  if (!(await ensureReminderPermission())) await Linking.openSettings().catch(() => {});
}
/** Opens Android's "Alarms & reminders" page for FinTrack. */
export async function fixExactAlarms(): Promise<void> {
  try {
    const N = await import('expo-notifications');
    await N.requestExactAlarmPermissionsAsync();
  } catch { await Linking.openSettings().catch(() => {}); }
}
/** Opens FinTrack's app settings, where Battery → Unrestricted is. */
export async function fixBattery(): Promise<void> {
  await Linking.openSettings().catch(() => {});
}

/** Any reminder turned on? */
export const remindersOn = (meta: Record<string, string>) =>
  meta.nudge === '1' || meta.backupRemind === '1' || (meta.remind || '{}') !== '{}' || (meta.cardRemind ?? '1') === '1' && (meta.cards || '{}') !== '{}';

/** Live health: checked on mount and each time the app comes back to the front (after the user changed a setting). */
export function useReminderHealth(enabled = true): [RemindHealth | null, () => void] {
  const [h, setH] = useState<RemindHealth | null>(null);
  const check = useCallback(() => { void reminderHealth().then(setH); }, []);
  useEffect(() => {
    if (!enabled) return;
    check();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') check(); });
    return () => sub.remove();
  }, [enabled, check]);
  return [h, check];
}
