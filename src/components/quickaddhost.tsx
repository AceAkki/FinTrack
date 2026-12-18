import { useEffect, useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import { useNav } from '../nav';
import { useStore } from '../store';
import { parseQuickAdd } from '../quickadd';
import { NUDGE_CATEGORY, QUICK_ADD_ACTION } from '../reminders';
import { fmtAmt, todayYmd } from '../format';
import { notice, toast } from '../ui';
import type { Recurring } from '../types';

/**
 * Two ways into the app that skip the Home screen:
 *  - a reply typed on the "Log today's spending?" reminder ("250 lunch") is saved as an entry;
 *    tapping the reminder itself opens the Add screen;
 *  - long-press shortcuts on the app icon: Add expense, Add income and the 3 recurring entries used last.
 * Renders nothing. Both native modules are loaded lazily, so a build without them simply skips this.
 */
const handled = new Set<string>();

export function QuickAddHost() {
  const s = useStore();
  const nav = useNav();
  const sRef = useRef(s); sRef.current = s;
  const navRef = useRef(nav); navRef.current = nav;

  // ---- reminder replies
  useEffect(() => {
    if (!s.ready || Platform.OS === 'web') return;
    let sub: { remove: () => void } | undefined;
    let alive = true;
    void (async () => {
      try {
        const N = await import('expo-notifications');
        const handle = async (r: import('expo-notifications').NotificationResponse) => {
          const req = r.notification.request;
          if (req.content.categoryIdentifier !== NUDGE_CATEGORY && !req.identifier.startsWith('ft-nudge-')) return;
          const key = req.identifier + '|' + r.actionIdentifier + '|' + (r.userText ?? '');
          const st = sRef.current;
          // the same response can arrive twice (launch + listener) and again on the next launch
          if (handled.has(key) || st.meta.qaLast === key) return;
          handled.add(key);
          await st.setMeta('qaLast', key);
          void N.dismissNotificationAsync(req.identifier).catch(() => {});
          if (r.actionIdentifier === QUICK_ADD_ACTION) {
            const text = (r.userText ?? '').trim();
            if (!text) { navRef.current.push({ name: 'add' }); return; }
            const p = parseQuickAdd(text, st.mains, st.tx);
            if (!p.ok) {
              notice('Could not read that', p.error + '. The Add screen is open so you can enter it.');
              navRef.current.push({ name: 'add', preset: { description: text } });
              return;
            }
            await st.addTx({ ...p.tx, date: todayYmd() });
            toast('Added ₹' + fmtAmt(p.tx.amount) + ' · ' + p.categoryText);
          } else if (r.actionIdentifier === N.DEFAULT_ACTION_IDENTIFIER) {
            navRef.current.push({ name: 'add' });
          }
        };
        const last = await N.getLastNotificationResponseAsync();
        if (last && alive) await handle(last);
        if (alive) sub = N.addNotificationResponseReceivedListener((r) => { void handle(r); });
      } catch { /* notifications unavailable */ }
    })();
    return () => { alive = false; sub?.remove(); };
  }, [s.ready]);

  // ---- app icon shortcuts
  const recent = useMemo(() => lastUsedRecurring(s.recurring, s.tx, 3), [s.recurring, s.tx]);
  const sig = recent.map((r) => r.id + ':' + r.name).join(',');
  useEffect(() => {
    if (!s.ready || Platform.OS !== 'android') return;
    void (async () => {
      try {
        const Q = await import('expo-quick-actions');
        const items = [
          { id: 'expense', title: 'Add expense', icon: null },
          { id: 'income', title: 'Add income', icon: null },
          ...recent.map((r) => ({ id: 'rec-' + r.id, title: r.name, icon: null, params: { rid: r.id } })),
        ];
        await Q.setItems(items.slice(0, Q.maxCount ?? 5));
      } catch { /* shortcuts unavailable in this build */ }
    })();
  }, [s.ready, sig]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!s.ready || Platform.OS !== 'android') return;
    let sub: { remove: () => void } | undefined;
    let alive = true;
    void (async () => {
      try {
        const Q = await import('expo-quick-actions');
        const open = (a: { id: string; params?: Record<string, unknown> | null }) => {
          const nv = navRef.current, st = sRef.current;
          if (a.id === 'expense') nv.push({ name: 'add', type: 'Expense' });
          else if (a.id === 'income') nv.push({ name: 'add', type: 'Income' });
          else if (a.id.startsWith('rec-')) {
            const r = st.recurring.find((x) => x.id === Number(a.params?.rid));
            if (!r) { nv.push({ name: 'add' }); return; }
            // filled in from the recurring entry; one tap on Save adds it
            nv.push({ name: 'add', preset: { date: todayYmd(), main: r.main, sub: r.sub, description: r.description, amount: r.amount, payment: r.payment, notes: 'Recurring: ' + r.name, account: r.account, toAccount: r.toAccount } });
          }
        };
        if (Q.initial && alive) open(Q.initial);
        if (alive) sub = Q.addListener(open);
      } catch { /* shortcuts unavailable in this build */ }
    })();
    return () => { alive = false; sub?.remove(); };
  }, [s.ready]);

  return null;
}

/** Recurring entries ordered by when they were last added (matched like the reminders do), newest first. */
function lastUsedRecurring(list: Recurring[], txs: { date: string; main: string; description: string; amount: number }[], n: number): Recurring[] {
  const lastDate = new Map<number, string>();
  for (const r of list) {
    let d = '';
    for (const t of txs) if (t.main === r.main && t.description === r.description && t.amount === r.amount && t.date > d) d = t.date;
    lastDate.set(r.id, d);
  }
  return [...list].sort((a, b) => (lastDate.get(b.id)! < lastDate.get(a.id)! ? -1 : lastDate.get(b.id)! > lastDate.get(a.id)! ? 1 : b.id - a.id)).slice(0, n);
}
