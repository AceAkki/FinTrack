// Backup file (JSON) -> ImportData, checking every field so a damaged file fails cleanly before anything is replaced.
import type { Account, BudgetRow, ImportData, MainCat, NewInvestment, NewRecurring, NewTx } from './types';
import { TX_TYPES } from './types';

const s = (v: unknown) => (v == null ? '' : String(v));
const n = (v: unknown) => {
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
};
const nOrNull = (v: unknown) => (v == null || v === '' ? null : n(v));
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function backupToImport(j: any): ImportData {
  const tx: NewTx[] = arr(j.tx).map((t, i) => {
    const date = s(t?.date);
    if (!YMD.test(date)) throw new Error('entry ' + (i + 1) + ' has no valid date');
    if (!s(t?.main)) throw new Error('entry ' + (i + 1) + ' has no category');
    return {
      date, main: s(t.main), sub: s(t.sub), description: s(t.description), amount: n(t.amount), payment: s(t.payment), notes: s(t.notes),
      share: n(t.share), splitWith: s(t.splitWith), repaid: n(t.repaid), account: s(t.account), toAccount: s(t.toAccount),
    };
  });
  const mains: MainCat[] = arr(j.mains)
    .filter((m) => s(m?.name))
    .map((m) => ({ name: s(m.name), type: TX_TYPES.includes(m.type) ? m.type : 'Expense', subs: arr(m.subs).map(s).filter(Boolean) }));
  const accounts: Account[] = arr(j.accounts)
    .filter((a) => s(a?.name))
    .map((a) => ({ name: s(a.name), kind: s(a.kind) || 'Bank', opening: n(a.opening), statement: nOrNull(a.statement) }));
  const investments: NewInvestment[] = arr(j.investments)
    .filter((i) => s(i?.name))
    .map((i) => ({ name: s(i.name), category: s(i.category), heldAt: s(i.heldAt), startDate: s(i.startDate), otherInvested: n(i.otherInvested), currentValue: nOrNull(i.currentValue), valueDate: s(i.valueDate), notes: s(i.notes) }));
  const budgets: BudgetRow[] = arr(j.budgets)
    .filter((b) => s(b?.category) && n(b.monthly) > 0)
    .map((b) => ({ category: s(b.category), monthly: n(b.monthly) }));
  const recurring: NewRecurring[] = arr(j.recurring)
    .filter((r) => s(r?.main))
    .map((r) => ({ name: s(r.name) || s(r.description) || s(r.main), main: s(r.main), sub: s(r.sub), description: s(r.description), amount: n(r.amount), payment: s(r.payment), account: s(r.account), toAccount: s(r.toAccount), day: Math.min(31, Math.max(1, Math.round(n(r.day)) || 1)) }));
  const meta: Record<string, string> = {};
  if (j.meta && typeof j.meta === 'object') for (const [k, v] of Object.entries(j.meta)) meta[k] = s(v);
  return { tx, mains, accounts, investments, budgets, recurring, meta, startDate: meta.startDate || null };
}
