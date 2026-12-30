import { Platform } from 'react-native';
import { fmtAmt } from './format';
import type { Recurring } from './types';
import { backupStatus } from './backup';

/* Local reminders: "Rent due tomorrow" for recurring entries, and a daily "Log today's spending?" nudge.
   They are scheduled ahead with the phone's own alarm clock, so they appear even if the app is closed; the
   app re-plans them whenever the relevant data changes and each time it opens. */

const PREFIX = 'ft-';
const CHANNEL = 'reminders';

export interface ReminderPlan { id: string; title: string; body: string; at: Date; category?: string }

/** The daily nudge carries a reply box: "250 lunch" adds the entry (see quickadd.ts). */
export const NUDGE_CATEGORY = 'ft-nudge';
export const QUICK_ADD_ACTION = 'quick-add';
export interface PlanInput {
  recurring: Recurring[];
  meta: Record<string, string>;
  doneIds: number[]; // recurring items already added this month
  hasEntryToday: boolean;
  now: Date;
  /** Unpaid credit card bills (see cards.ts); reminded 3 days before and on the due day. */
  cardDues?: { account: string; dueDate: string; amount: number }[];
}

const p2 = (n: number) => (n < 10 ? '0' + n : '' + n);
const ymd = (d: Date) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());

/** Per-item "days before" choice, kept as JSON in settings: { "<recurring id>": 0..3 }. Missing = off. */
export function parseRemind(meta: Record<string, string>): Record<string, number> {
  try {
    const j = JSON.parse(meta.remind || '{}');
    const out: Record<string, number> = {};
    for (const k of Object.keys(j)) if (typeof j[k] === 'number' && j[k] >= 0 && j[k] <= 7) out[k] = j[k];
    return out;
  } catch { return {}; }
}
export const MAX_NUDGES = 4;
/** Daily log reminder times, "HH:MM", earliest first. `nudgeTime` is the single time older versions saved. */
export function nudgeTimes(meta: Record<string, string>): string[] {
  const ok = (meta.nudgeTimes || meta.nudgeTime || '').split(',').filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  const list = [...new Set(ok)].sort().slice(0, MAX_NUDGES);
  return list.length ? list : ['21:00'];
}
/** Weekdays to remind on, 0 = Sunday. Every day unless some were turned off. */
export function nudgeDays(meta: Record<string, string>): number[] {
  const d = [...new Set((meta.nudgeDays || '').split('').map(Number).filter((n) => n >= 0 && n <= 6))].sort();
  return d.length ? d : [0, 1, 2, 3, 4, 5, 6];
}

/** Which reminders should exist right now. Pure, so it can be tested. */
export function planReminders(i: PlanInput): ReminderPlan[] {
  const out: ReminderPlan[] = [];
  const remind = parseRemind(i.meta);
  for (const r of i.recurring) {
    const before = remind[String(r.id)];
    if (before == null) continue;
    for (let k = 0; k < 3; k++) {
      const y = i.now.getFullYear(), m = i.now.getMonth() + k;
      const dim = new Date(y, m + 1, 0).getDate();
      const due = new Date(y, m, Math.min(Math.max(1, r.day), dim));
      if (k === 0 && i.doneIds.includes(r.id) && due <= i.now) continue;
      if (i.doneIds.includes(r.id) && due.getFullYear() === i.now.getFullYear() && due.getMonth() === i.now.getMonth()) continue;
      const at = new Date(due.getFullYear(), due.getMonth(), due.getDate() - before, 9, 0, 0);
      if (at <= i.now) continue;
      out.push({
        id: PREFIX + 'due-' + r.id + '-' + ymd(due),
        title: before === 0 ? r.name + ' is due today' : before === 1 ? r.name + ' is due tomorrow' : r.name + ' is due in ' + before + ' days',
        body: '₹' + fmtAmt(r.amount) + ' · tap to open FinTrack',
        at,
      });
    }
  }
  // credit card bills still unpaid: 3 days before, and on the day
  if ((i.meta.cardRemind ?? '1') === '1') for (const b of i.cardDues ?? []) {
    if (b.amount < 1) continue;
    const [y, m, d] = b.dueDate.split('-').map(Number);
    for (const before of [3, 0]) {
      const at = new Date(y, m - 1, d - before, 9, 0, 0);
      if (at <= i.now) continue;
      out.push({
        id: PREFIX + 'card-' + b.account.replace(/[^A-Za-z0-9]/g, '') + '-' + b.dueDate + '-' + before,
        title: before === 0 ? b.account + ' bill is due today' : b.account + ' bill is due in ' + before + ' days',
        body: '₹' + fmtAmt(b.amount) + ' to pay · tap to open FinTrack',
        at,
      });
    }
  }
  // backup reminder: on its own schedule, whether or not auto-backup is on (that file stays on this phone)
  if (i.meta.backupRemind === '1') {
    const st = backupStatus(i.meta, ymd(i.now));
    const [dy, dm, dd] = st.dueOn.split('-').map(Number);
    const today0 = new Date(i.now.getFullYear(), i.now.getMonth(), i.now.getDate());
    const first = new Date(dy, dm - 1, dd);
    const start = first > today0 ? first : today0;
    for (let k = 0; k < 3; k++) {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + k, 10, 0, 0);
      if (day <= i.now) continue;
      const since = st.since.split('-').map(Number);
      const n = Math.round((Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) - Date.UTC(since[0], since[1] - 1, since[2])) / 86400000);
      out.push({ id: PREFIX + 'backup-' + ymd(day), title: 'Time to back up', body: 'It has been ' + n + ' days since you last saved a copy. Tap to open FinTrack.', at: day });
    }
  }
  if (i.meta.nudge === '1') {
    const days = nudgeDays(i.meta), always = i.meta.nudgeAlways === '1';
    for (let d = 0; d < 14; d++) for (const t of nudgeTimes(i.meta)) {
      const [h, m] = t.split(':').map(Number);
      const at = new Date(i.now.getFullYear(), i.now.getMonth(), i.now.getDate() + d, h, m, 0);
      if (at <= i.now || !days.includes(at.getDay())) continue;
      if (d === 0 && i.hasEntryToday && !always) continue;
      out.push({ id: PREFIX + 'nudge-' + ymd(at) + '-' + t.replace(':', ''), title: "Log today's spending?", body: 'Reply with the amount and what it was, e.g. 250 lunch.', at, category: NUDGE_CATEGORY });
    }
  }
  return out;
}

/** Asks for notification permission (call when the user turns a reminder on). Returns whether it is granted. */
export async function ensureReminderPermission(): Promise<boolean> {
  try {
    const N = await import('expo-notifications');
    if (Platform.OS === 'android') await N.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: N.AndroidImportance.DEFAULT });
    const perm = await N.getPermissionsAsync();
    if (perm.granted) return true;
    if (!perm.canAskAgain) return false;
    return (await N.requestPermissionsAsync()).granted;
  } catch { return false; }
}

/** Replaces every reminder this app scheduled with the current plan. Never throws. */
export async function syncReminders(i: PlanInput): Promise<void> {
  try {
    const N = await import('expo-notifications');
    const plan = planReminders(i);
    const old = await N.getAllScheduledNotificationsAsync();
    for (const n of old) if (n.identifier.startsWith(PREFIX)) await N.cancelScheduledNotificationAsync(n.identifier);
    if (!plan.length) return;
    const perm = await N.getPermissionsAsync();
    if (!perm.granted) return;
    if (Platform.OS === 'android') await N.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: N.AndroidImportance.DEFAULT });
    if (plan.some((p) => p.category === NUDGE_CATEGORY)) {
      await N.setNotificationCategoryAsync(NUDGE_CATEGORY, [
        { identifier: QUICK_ADD_ACTION, buttonTitle: 'Add expense', textInput: { submitButtonTitle: 'Add', placeholder: '250 lunch · +5000 for income' }, options: { opensAppToForeground: true } },
      ]).catch(() => {});
    }
    for (const p of plan) {
      await N.scheduleNotificationAsync({
        identifier: p.id,
        content: { title: p.title, body: p.body, ...(p.category ? { categoryIdentifier: p.category } : {}) },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: CHANNEL },
      });
    }
  } catch { /* notifications unavailable: ignore */ }
}
