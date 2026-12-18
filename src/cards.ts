// Credit card billing cycles: what the last statement asked for, what is still due and by when, and what has
// been spent since (unbilled). No React Native imports, so it can be tested in Node.
import { accountBalances, typeMap, typeOf } from './calc';
import type { Account, MainCat, Tx } from './types';

/** Per card, kept as JSON in settings (meta.cards), keyed by the account name. */
export interface CardCycle {
  stmtDay: number; // day of the month the statement is made (1–28)
  dueDay: number; // day of the month the payment is due (1–28)
  limit?: number; // credit limit, optional
}

export function parseCards(meta: Record<string, string>): Record<string, CardCycle> {
  try {
    const j = JSON.parse(meta.cards || '{}');
    const out: Record<string, CardCycle> = {};
    for (const k of Object.keys(j)) {
      const v = j[k];
      if (v && v.stmtDay >= 1 && v.stmtDay <= 31 && v.dueDay >= 1 && v.dueDay <= 31) out[k] = { stmtDay: v.stmtDay, dueDay: v.dueDay, limit: v.limit > 0 ? v.limit : undefined };
    }
    return out;
  } catch { return {}; }
}

const p2 = (n: number) => (n < 10 ? '0' + n : '' + n);
const ymd = (d: Date) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
/** Day `day` of the given month, moved back to the month's last day when the month is shorter. */
const onDay = (y: number, m: number, day: number) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
const daysBetween = (a: Date, b: Date) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);

export interface CardBill {
  account: string;
  stmtDate: string; // last statement date, YYYY-MM-DD
  dueDate: string; // when that statement must be paid
  daysToDue: number; // negative once overdue
  billed: number; // what the last statement asked for (what you owed on the card that day)
  paid: number; // paid into the card since that statement
  due: number; // still to pay on that statement (0 once paid)
  unbilled: number; // spent on the card since the statement: goes on the next one
  owedNow: number; // everything owed on the card today
  limit?: number;
  available?: number; // limit minus what is owed now
  nextStmtDate: string;
}

/**
 * The bill for one card today. The statement amount is what the card owed at the end of the statement day;
 * payments into the card after that day reduce it. Spending after it is unbilled.
 */
export function cardBill(name: string, cycle: CardCycle, txs: Tx[], accounts: Account[], mains: MainCat[], now: Date): CardBill | null {
  if (!accounts.some((a) => a.name === name)) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let stmt = onDay(today.getFullYear(), today.getMonth(), cycle.stmtDay);
  if (stmt > today) stmt = onDay(today.getFullYear(), today.getMonth() - 1, cycle.stmtDay);
  const nextStmt = onDay(stmt.getFullYear(), stmt.getMonth() + 1, cycle.stmtDay);
  // due day on or before the statement day means it falls in the next month (statement 15th, due 5th)
  const due = cycle.dueDay > cycle.stmtDay ? onDay(stmt.getFullYear(), stmt.getMonth(), cycle.dueDay) : onDay(stmt.getFullYear(), stmt.getMonth() + 1, cycle.dueDay);
  const stmtKey = ymd(stmt), todayKey = ymd(today);

  const owedOn = (list: Tx[]) => {
    const row = accountBalances(list, accounts, mains).find((r) => r.name === name);
    return row ? Math.max(0, -row.balance) : 0;
  };
  const billed = owedOn(txs.filter((t) => t.date <= stmtKey));
  const owedNow = owedOn(txs.filter((t) => t.date <= todayKey));

  const tm = typeMap(mains);
  const def = accounts.length ? accounts[0].name : '';
  let paid = 0, unbilled = 0;
  for (const t of txs) {
    if (t.date <= stmtKey || t.date > todayKey) continue;
    const ty = typeOf(t, tm);
    const from = t.account || (ty === 'Transfer' ? '' : def);
    if (ty === 'Transfer' && t.toAccount === name) paid += t.amount;
    if (from !== name) continue;
    if (ty === 'Income') paid += t.amount; // a refund or cashback credited to the card
    else if (ty === 'Expense') unbilled += t.amount - t.repaid;
    else unbilled += t.amount;
  }
  const left = Math.max(0, billed - paid);
  return {
    account: name, stmtDate: stmtKey, dueDate: ymd(due), daysToDue: daysBetween(today, due),
    billed, paid, due: left < 0.5 ? 0 : left, unbilled, owedNow, limit: cycle.limit,
    available: cycle.limit ? cycle.limit - owedNow : undefined, nextStmtDate: ymd(nextStmt),
  };
}

/** Bills for every card that has its dates set. */
export function allCardBills(meta: Record<string, string>, txs: Tx[], accounts: Account[], mains: MainCat[], now: Date): CardBill[] {
  const cycles = parseCards(meta);
  return Object.keys(cycles).map((n) => cardBill(n, cycles[n], txs, accounts, mains, now)).filter((b): b is CardBill => b != null);
}
