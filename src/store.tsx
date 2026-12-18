import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as db from './db';
import { DEFAULT_PAYMENT_METHODS } from './defaults';
import { budgetLines, typeMap, type TypeMap } from './calc';
import { fmt, MONTHS, todayYmd } from './format';
import { notify } from './notify';
import { syncReminders } from './reminders';
import { allCardBills } from './cards';
import { backupJson, backupStatus } from './backup';
import { writeAutoBackup } from './autobackup';
import { AppState } from 'react-native';
import type { Account, Data, ImportData, Investment, MainCat, NewInvestment, NewRecurring, NewTx, Recurring, Tx } from './types';

function parsePayments(v: string | undefined): string[] {
  try {
    const a = v ? JSON.parse(v) : null;
    if (Array.isArray(a) && a.every((x) => typeof x === 'string')) return a;
  } catch {
    /* fall through */
  }
  return DEFAULT_PAYMENT_METHODS;
}

const EMPTY: Data = { tx: [], mains: [], accounts: [], investments: [], budgets: [], recurring: [], meta: {} };

export interface Store extends Data {
  ready: boolean;
  tm: TypeMap;
  startDate: string;
  startBalance: number;
  defaultAccount: string;
  payments: string[];
  addTx: (t: NewTx) => Promise<void>;
  editTx: (t: Tx) => Promise<void>;
  removeTx: (id: number) => Promise<void>;
  restoreTx: (t: Tx) => Promise<void>;
  patchTx: (patches: { id: number; payment?: string; account?: string }[]) => Promise<void>;
  setMeta: (k: string, v: string) => Promise<void>;
  setMains: (m: MainCat[]) => Promise<void>;
  renameMain: (o: string, n: string) => Promise<void>;
  renameSub: (main: string, o: string, n: string) => Promise<void>;
  setAccounts: (a: Account[], opts?: db.SaveAccountsOpts) => Promise<void>;
  saveInvestment: (i: Investment | (NewInvestment & { id?: undefined })) => Promise<void>;
  removeInvestment: (id: number) => Promise<void>;
  saveBudget: (category: string, monthly: number) => Promise<void>;
  saveRecurring: (r: Recurring | (NewRecurring & { id?: undefined })) => Promise<void>;
  removeRecurring: (id: number) => Promise<void>;
  importData: (d: ImportData, mode: 'replace' | 'merge') => Promise<number>;
  wipe: () => Promise<void>;
  /** Writes a backup into the chosen folder if one is due (or always with force). Returns true if it wrote one. */
  autoBackup: (force?: boolean) => Promise<boolean>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = (): Store => {
  const s = useContext(Ctx);
  if (!s) throw new Error('Store missing');
  return s;
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY);
  const [ready, setReady] = useState(false);
  const ref = useRef<Data>(EMPTY);
  ref.current = data;

  const reload = useCallback(async () => {
    const d = await db.loadAll();
    setData(d);
    ref.current = d;
    return d;
  }, []);
  useEffect(() => {
    reload().then(() => setReady(true));
  }, [reload]);

  // Keep the scheduled reminders (bills due, daily nudge) in step with the data; re-planned only when something they depend on changes.
  const remindSig = useMemo(() => {
    const today = todayYmd(), month = today.slice(0, 7);
    const done = data.recurring.filter((r) => data.tx.some((t) => t.date.startsWith(month) && t.main === r.main && t.description === r.description && t.amount === r.amount)).map((r) => r.id);
    return JSON.stringify({ rec: data.recurring.map((r) => [r.id, r.name, r.amount, r.day]), remind: data.meta.remind || '', backup: [data.meta.backupRemind, data.meta.backupDays, data.meta.lastBackup, data.meta.backupSince, data.meta.autoBackup, data.meta.autoBackupDir, data.meta.autoBackupError], nudge: data.meta.nudge || '', time: data.meta.nudgeTime || '', today, hasToday: data.tx.some((t) => t.date === today), done,
      cards: (data.meta.cardRemind ?? '1') === '1' ? allCardBills(data.meta, data.tx, data.accounts, data.mains, new Date()).map((b) => ({ account: b.account, dueDate: b.dueDate, amount: Math.round(b.due) })) : [] });
  }, [data.accounts, data.mains, data.meta.cards, data.meta.cardRemind, data.recurring, data.tx, data.meta.remind, data.meta.nudge, data.meta.nudgeTime, data.meta.backupRemind, data.meta.backupDays, data.meta.lastBackup, data.meta.backupSince, data.meta.autoBackup, data.meta.autoBackupDir, data.meta.autoBackupError]);
  useEffect(() => {
    if (!ready) return;
    const j = JSON.parse(remindSig) as { hasToday: boolean; done: number[]; cards: { account: string; dueDate: string; amount: number }[] };
    void syncReminders({ recurring: data.recurring, meta: data.meta, doneIds: j.done, hasEntryToday: j.hasToday, now: new Date(), cardDues: j.cards });
  }, [ready, remindSig]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-backup: when the app opens or comes back to the front, write a backup into the chosen folder if one is due.
  const autoBusy = useRef(false);
  const autoBackup = useCallback(async (force = false): Promise<boolean> => {
    const d = ref.current;
    if (autoBusy.current || d.meta.autoBackup !== '1' || !d.meta.autoBackupDir) return false;
    const today = todayYmd();
    if (!force && !backupStatus(d.meta, today).due) return false;
    autoBusy.current = true;
    try {
      await writeAutoBackup(d.meta.autoBackupDir, backupJson(d), today);
      await db.setMeta('lastBackup', today);
      await db.setMeta('autoBackupError', '');
      await reload();
      return true;
    } catch (e) {
      await db.setMeta('autoBackupError', e instanceof Error && e.message ? e.message : 'Could not write to the folder');
      await reload();
      return false;
    } finally { autoBusy.current = false; }
  }, [reload]);
  useEffect(() => {
    if (!ready) return;
    void autoBackup();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void autoBackup(); });
    return () => sub.remove();
  }, [ready, autoBackup]);

  const alertIfNeeded = useCallback(async (t: NewTx, before: Data, after: Data) => {
    if (after.meta.alerts === '0') return;
    const tm = typeMap(after.mains);
    if (tm.get(t.main) !== 'Expense') return;
    const y = Number(t.date.slice(0, 4)), m0 = Number(t.date.slice(5, 7)) - 1;
    const prev = budgetLines(before.tx, before.mains, before.budgets, y, m0).find((l) => l.category === t.main);
    const now = budgetLines(after.tx, after.mains, after.budgets, y, m0).find((l) => l.category === t.main);
    if (!now || !now.status || now.status === 'OK' || prev?.status === now.status) return;
    await notify(
      now.status === 'Over budget' ? t.main + ' is over budget' : t.main + ' is near its limit',
      MONTHS[m0] + ': spent ' + fmt(now.spent) + ' of ' + fmt(now.monthly),
    );
  }, []);

  const value = useMemo<Store>(() => {
    const earliest = data.tx.length ? data.tx.reduce((a, t) => (t.date < a ? t.date : a), data.tx[0].date) : todayYmd();
    return {
      ...data,
      ready,
      tm: typeMap(data.mains),
      startDate: data.meta.startDate || earliest,
      startBalance: data.accounts.reduce((s, a) => s + a.opening, 0),
      defaultAccount: data.accounts.length ? data.accounts[0].name : '',
      payments: parsePayments(data.meta.payments),
      addTx: async (t) => {
        const before = ref.current;
        await db.insertTx(t);
        const after = await reload();
        await alertIfNeeded(t, before, after);
      },
      editTx: async (t) => { await db.updateTx(t); await reload(); },
      removeTx: async (id) => { await db.deleteTx(id); await reload(); },
      restoreTx: async (t) => { await db.restoreTx(t); await reload(); },
      patchTx: async (p) => { await db.patchTx(p); await reload(); },
      setMeta: async (k, v) => { await db.setMeta(k, v); await reload(); },
      setMains: async (m) => { await db.saveCategories(m); await reload(); },
      renameMain: async (o, n) => { await db.renameMain(o, n); await reload(); },
      renameSub: async (main, o, n) => { await db.renameSub(main, o, n); await reload(); },
      setAccounts: async (a, opts) => {
        // Entries with no account belong to the default (first) account: keep them where they are
        // when the default account changes (made default, deleted, or the list reordered).
        const oldDefault = ref.current.accounts[0]?.name ?? '';
        const newDefault = a[0]?.name ?? '';
        const renamedDefault = opts?.renamed && opts.renamed.from === oldDefault && opts.renamed.to === newDefault;
        const pinDefault = oldDefault && oldDefault !== newDefault && !renamedDefault ? oldDefault : undefined;
        await db.saveAccounts(a, { ...opts, pinDefault });
        await reload();
      },
      saveInvestment: async (i) => { await db.saveInvestment(i); await reload(); },
      removeInvestment: async (id) => { await db.deleteInvestment(id); await reload(); },
      saveBudget: async (c, m) => { await db.saveBudget(c, m); await reload(); },
      saveRecurring: async (r) => { await db.saveRecurring(r); await reload(); },
      removeRecurring: async (id) => { await db.deleteRecurring(id); await reload(); },
      importData: async (d, mode) => { const n = await db.importData(d, mode); await reload(); return n; },
      wipe: async () => { await db.wipeAll(); await reload(); },
      autoBackup,
    };
  }, [data, ready, reload, alertIfNeeded, autoBackup]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
