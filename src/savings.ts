// The monthly savings target: a fixed amount or a share of the month's income, kept in settings (meta.saveTarget).
// "Saved" in a month = Investment entries (SIPs, FDs, gold…) + money added to savings goals that month.
// No React Native imports.
import { typeMap, typeOf } from './calc';
import { goalInfo, parseGoals } from './goals';
import type { MainCat, Tx } from './types';

export interface SaveTarget { mode: 'amount' | 'percent'; value: number }

export function parseTarget(meta: Record<string, string>): SaveTarget | null {
  try {
    const j = JSON.parse(meta.saveTarget || 'null');
    if (j && (j.mode === 'amount' || j.mode === 'percent') && j.value > 0) return { mode: j.mode, value: j.mode === 'percent' ? Math.min(100, j.value) : j.value };
  } catch { /* not set */ }
  return null;
}

const p2 = (n: number) => (n < 10 ? '0' + n : '' + n);
export const monthKey = (y: number, m0: number) => y + '-' + p2(m0 + 1);

export interface MonthSaving { income: number; invested: number; toGoals: number; saved: number; target: number | null }

/** Income, money saved and the target for each month of a year (index 0 = January). */
export function savingsByMonth(txs: Tx[], mains: MainCat[], meta: Record<string, string>, year: number): MonthSaving[] {
  const tm = typeMap(mains);
  const out: MonthSaving[] = Array.from({ length: 12 }, () => ({ income: 0, invested: 0, toGoals: 0, saved: 0, target: null }));
  const yp = year + '-';
  for (const t of txs) {
    if (!t.date.startsWith(yp)) continue;
    const m = Number(t.date.slice(5, 7)) - 1, ty = typeOf(t, tm);
    if (ty === 'Income') out[m].income += t.amount;
    else if (ty === 'Investment') out[m].invested += t.amount;
  }
  for (const g of parseGoals(meta)) for (const a of g.adds) if (a.date.startsWith(yp)) out[Number(a.date.slice(5, 7)) - 1].toGoals += a.amount;
  const tg = parseTarget(meta);
  for (const r of out) {
    r.saved = r.invested + r.toGoals;
    r.target = tg ? (tg.mode === 'amount' ? tg.value : (r.income * tg.value) / 100) : null;
  }
  return out;
}

/** What the dated goals need each month to finish on time: a starting point for the target. */
export function goalsNeedPerMonth(meta: Record<string, string>, today: string): number {
  return parseGoals(meta).reduce((a, g) => a + (goalInfo(g, today).perMonth ?? 0), 0);
}

/** Money set aside in goals. It still sits in the bank, so it is not spendable (delete a goal once its money is used). */
export function heldInGoals(meta: Record<string, string>, today: string): number {
  return parseGoals(meta).reduce((a, g) => a + goalInfo(g, today).saved, 0);
}
