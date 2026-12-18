import type { Account, BudgetRow, Investment, MainCat, Tx, TxType } from './types';
import { daysBetween, monthStart, nextMonthStart } from './format';

export type TypeMap = Map<string, TxType>;
export function typeMap(mains: MainCat[]): TypeMap {
  return new Map(mains.map((m) => [m.name, m.type]));
}
export function typeOf(t: Tx, tm: TypeMap): TxType | '?' {
  return tm.get(t.main) ?? '?';
}
/** What every report counts: the part you actually bore. */
export const myAmount = (t: Tx) => t.amount - t.share;

export const LENT = 'Lent to Someone';
export const RECEIVED_BACK = 'Received Back from Someone';
export const BORROWED = 'Borrowed from Someone';
export const PAID_BACK = 'Paid Back to Someone';
/** Transfer sub-categories the calculations depend on; every install must have them. */
export const LENDING_SUBS = [LENT, RECEIVED_BACK, BORROWED, PAID_BACK];

/** Money other people still owe you (positive) from this row. */
export function owed(t: Tx, tm: TypeMap): number {
  if (typeOf(t, tm) === 'Transfer') {
    if (t.sub === LENT) return t.amount - t.repaid;
    if (t.sub === RECEIVED_BACK) return -t.amount;
    return 0;
  }
  return t.share ? t.share - t.repaid : 0;
}
export function totalOwed(txs: Tx[], tm: TypeMap): number {
  let s = 0;
  for (const t of txs) s += owed(t, tm);
  return s;
}

/** Money you still owe other people (positive) from this row: borrowed minus what you have repaid. */
export function iOwe(t: Tx, tm: TypeMap): number {
  if (typeOf(t, tm) !== 'Transfer') return 0;
  if (t.sub === BORROWED) return t.amount - t.repaid;
  if (t.sub === PAID_BACK) return -t.amount;
  return 0;
}
export function totalIOwe(txs: Tx[], tm: TypeMap): number {
  let s = 0;
  for (const t of txs) s += iOwe(t, tm);
  return s;
}

/** Problems worth a look, same ideas as the workbook's Check column. */
export function checkTx(t: Tx, mains: MainCat[], accounts: Account[]): string {
  const m = mains.find((x) => x.name === t.main);
  if (!m) return 'Unknown category';
  if (t.sub && !m.subs.includes(t.sub)) return 'Sub not in main';
  if (t.share > t.amount) return 'Share > amount';
  const names = new Set(accounts.map((a) => a.name));
  if (m.type === 'Transfer') {
    const bothSides = ['Between My Accounts', 'Cash Withdrawal / Deposit', 'Credit Card Payment', 'Wallet Top-up'].includes(t.sub);
    if ((bothSides && !t.account && !t.toAccount) || (t.account && t.account === t.toAccount)) return 'Transfer needs From/To';
  }
  if ((t.account && !names.has(t.account)) || (t.toAccount && !names.has(t.toAccount))) return 'Unknown account';
  return '';
}

export interface Summary {
  income: number[];
  expense: number[];
  invest: number[];
  leftOver: number[];
  opening: number[];
  closing: number[];
  /** per main category: months[12] of My Amount */
  byCat: { name: string; type: TxType; months: number[]; total: number }[];
}
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export function monthlySummary(txs: Tx[], mains: MainCat[], year: number, startBalance: number, startDate: string): Summary {
  const tm = typeMap(mains);
  const income = Array(12).fill(0), expense = Array(12).fill(0), invest = Array(12).fill(0);
  const cats = new Map<string, number[]>();
  const before = Array(12).fill(0); // net (income - expense - invest) from startDate up to each month start
  let priorNet = 0; // everything from startDate to Dec of previous year
  const yStart = year + '-01-01';
  for (const t of txs) {
    const ty = typeOf(t, tm);
    if (ty !== 'Income' && ty !== 'Expense' && ty !== 'Investment') continue;
    const my = myAmount(t);
    const signed = ty === 'Income' ? my : -my;
    if (t.date >= startDate && t.date < yStart) priorNet += signed;
    if (t.date.slice(0, 4) !== String(year)) continue;
    const m = Number(t.date.slice(5, 7)) - 1;
    if (ty === 'Income') income[m] += my;
    else if (ty === 'Expense') expense[m] += my;
    else invest[m] += my;
    if (t.date >= startDate) for (let k = m + 1; k < 12; k++) before[k] += signed;
    let row = cats.get(t.main);
    if (!row) cats.set(t.main, (row = Array(12).fill(0)));
    row[m] += my;
  }
  const leftOver = income.map((v, i) => v - expense[i] - invest[i]);
  const opening = Array(12).fill(0), closing = Array(12).fill(0);
  for (let m = 0; m < 12; m++) {
    opening[m] = startBalance + priorNet + before[m];
    closing[m] = opening[m] + leftOver[m];
  }
  const order = mains.filter((m) => cats.has(m.name));
  const byCat = order.map((m) => {
    const months = cats.get(m.name) as number[];
    return { name: m.name, type: m.type, months, total: sum(months) };
  });
  return { income, expense, invest, leftOver, opening, closing, byCat };
}

export interface AccountRow {
  name: string;
  kind: string;
  opening: number;
  income: number;
  expense: number; // net of repaid
  invest: number;
  transOut: number;
  transIn: number;
  balance: number;
  statement: number | null;
  difference: number | null;
}
export function accountBalances(txs: Tx[], accounts: Account[], mains: MainCat[]): AccountRow[] {
  const tm = typeMap(mains);
  const def = accounts.length ? accounts[0].name : '';
  const rows = new Map<string, AccountRow>();
  for (const a of accounts)
    rows.set(a.name, { name: a.name, kind: a.kind, opening: a.opening, income: 0, expense: 0, invest: 0, transOut: 0, transIn: 0, balance: 0, statement: a.statement, difference: null });
  for (const t of txs) {
    const ty = typeOf(t, tm);
    const used = t.account || (ty === 'Transfer' ? '' : def);
    const r = rows.get(used);
    if (r) {
      if (ty === 'Income') r.income += t.amount;
      else if (ty === 'Expense') r.expense += t.amount - t.repaid;
      else if (ty === 'Investment') r.invest += t.amount;
      else if (ty === 'Transfer') r.transOut += t.amount;
    }
    if (ty === 'Transfer' && t.toAccount) {
      const to = rows.get(t.toAccount);
      if (to) to.transIn += t.amount;
    }
  }
  const out = [...rows.values()];
  for (const r of out) {
    r.balance = r.opening + r.income - r.expense - r.invest - r.transOut + r.transIn;
    r.difference = r.statement == null ? null : r.statement - r.balance;
  }
  return out;
}

export interface BudgetLine {
  category: string;
  monthly: number;
  spent: number;
  remaining: number;
  used: number | null;
  status: '' | 'OK' | 'Near limit' | 'Over budget';
  ytdSpent: number;
  ytdBudget: number;
}
export function budgetLines(txs: Tx[], mains: MainCat[], budgets: BudgetRow[], year: number, month0: number): BudgetLine[] {
  const tm = typeMap(mains);
  const from = monthStart(year, month0), to = nextMonthStart(year, month0), yFrom = year + '-01-01';
  const spent = new Map<string, number>(), ytd = new Map<string, number>();
  for (const t of txs) {
    if (typeOf(t, tm) !== 'Expense') continue;
    if (t.date >= from && t.date < to) spent.set(t.main, (spent.get(t.main) ?? 0) + myAmount(t));
    if (t.date >= yFrom && t.date < to) ytd.set(t.main, (ytd.get(t.main) ?? 0) + myAmount(t));
  }
  return budgets.map((b) => {
    const s = spent.get(b.category) ?? 0;
    const status = b.monthly > 0 ? (s > b.monthly ? 'Over budget' : s >= 0.8 * b.monthly ? 'Near limit' : 'OK') : '';
    return {
      category: b.category,
      monthly: b.monthly,
      spent: s,
      remaining: b.monthly - s,
      used: b.monthly > 0 ? s / b.monthly : null,
      status,
      ytdSpent: ytd.get(b.category) ?? 0,
      ytdBudget: b.monthly * (month0 + 1),
    };
  });
}

export interface InvestmentRow {
  inv: Investment;
  invested: number;
  received: number;
  gain: number | null;
  ret: number | null;
  annualised: number | null;
  valueUsed: number;
}
export function investmentRows(txs: Tx[], investments: Investment[], mains: MainCat[]): InvestmentRow[] {
  const tm = typeMap(mains);
  const key = (s: string) => s.trim().toLowerCase();
  const put = new Map<string, number>(), got = new Map<string, number>();
  for (const t of txs) {
    const ty = typeOf(t, tm);
    const k = key(t.description);
    if (ty === 'Investment') put.set(k, (put.get(k) ?? 0) + t.amount);
    else if (ty === 'Income') got.set(k, (got.get(k) ?? 0) + t.amount);
  }
  return investments.map((inv) => {
    const k = key(inv.name);
    const invested = (put.get(k) ?? 0) + inv.otherInvested;
    const received = got.get(k) ?? 0;
    const gain = inv.currentValue == null ? null : inv.currentValue + received - invested;
    const ret = gain == null || invested === 0 ? null : gain / invested;
    let annualised: number | null = null;
    if (ret != null && inv.startDate && inv.valueDate && invested > 0) {
      const days = daysBetween(inv.startDate, inv.valueDate);
      if (days >= 90) {
        const v = Math.pow(((inv.currentValue as number) + received) / invested, 365 / days) - 1;
        annualised = isFinite(v) ? v : null;
      }
    }
    return { inv, invested, received, gain, ret, annualised, valueUsed: inv.currentValue == null ? invested : inv.currentValue };
  });
}

export interface NetWorth {
  cashBank: number;
  cards: number;
  investments: number;
  owed: number;
  /** money you have borrowed from people and not yet repaid; subtracted from the total */
  iOwe: number;
  /** what is still owed on bank loans (see loans.ts); subtracted from the total */
  loans: number;
  total: number;
}
export function netWorth(accts: AccountRow[], inv: InvestmentRow[], owedTotal: number, iOweTotal = 0, loansTotal = 0): NetWorth {
  const cashBank = sum(accts.filter((a) => a.kind !== 'Credit Card').map((a) => a.balance));
  const cards = sum(accts.filter((a) => a.kind === 'Credit Card').map((a) => a.balance));
  const investments = sum(inv.map((i) => i.valueUsed));
  return { cashBank, cards, investments, owed: owedTotal, iOwe: iOweTotal, loans: loansTotal, total: cashBank + cards + investments + owedTotal - iOweTotal - loansTotal };
}

/** Top expense categories for one month (My Amount). */
export function topCategories(txs: Tx[], mains: MainCat[], year: number, month0: number, n = 10): { name: string; value: number }[] {
  const tm = typeMap(mains);
  const from = monthStart(year, month0), to = nextMonthStart(year, month0);
  const m = new Map<string, number>();
  for (const t of txs) {
    if (typeOf(t, tm) !== 'Expense' || t.date < from || t.date >= to) continue;
    m.set(t.main, (m.get(t.main) ?? 0) + myAmount(t));
  }
  return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, n);
}
/** Sub-category split of one main category for a year. */
export function subSplit(txs: Tx[], main: string, year: number): { name: string; value: number }[] {
  const m = new Map<string, number>();
  for (const t of txs) {
    if (t.main !== main || t.date.slice(0, 4) !== String(year)) continue;
    const k = t.sub || '(none)';
    m.set(k, (m.get(k) ?? 0) + myAmount(t));
  }
  return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}
export function yearsIn(txs: Tx[]): number[] {
  const s = new Set<number>([new Date().getFullYear()]);
  for (const t of txs) s.add(Number(t.date.slice(0, 4)));
  return [...s].sort((a, b) => a - b);
}

export interface MonthBalance {
  key: string; // YYYY-MM
  opening: number;
  closing: number;
  income: number; // money received into your accounts
  expense: number; // money paid out (net of what others paid back)
  invest: number;
  transfers: number; // net of transfers that leave or enter your accounts (lending, paying back, ...)
  change: number; // closing - opening
}
/** Month-end balances as real money: the total of all account balances, using the same rules as the Accounts screen
 *  (opening balances, income, expenses net of repaid, investments, and transfers out and in). */
export function monthBalances(txs: Tx[], accounts: Account[], mains: MainCat[], years: number[]): Map<string, MonthBalance> {
  const tm = typeMap(mains);
  const names = new Set(accounts.map((a) => a.name));
  const def = accounts.length ? accounts[0].name : '';
  const base = accounts.reduce((s, a) => s + a.opening, 0);
  const buckets = new Map<string, { income: number; expense: number; invest: number; transfers: number }>();
  for (const t of txs) {
    const ty = typeOf(t, tm);
    const used = t.account || (ty === 'Transfer' ? '' : def);
    const from = names.has(used);
    const key = t.date.slice(0, 7);
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { income: 0, expense: 0, invest: 0, transfers: 0 }));
    if (ty === 'Income') { if (from) b.income += t.amount; }
    else if (ty === 'Expense') { if (from) b.expense += t.amount - t.repaid; }
    else if (ty === 'Investment') { if (from) b.invest += t.amount; }
    else if (ty === 'Transfer') {
      if (from) b.transfers -= t.amount;
      if (t.toAccount && names.has(t.toAccount)) b.transfers += t.amount;
    }
  }
  const delta = (b: { income: number; expense: number; invest: number; transfers: number }) => b.income - b.expense - b.invest + b.transfers;
  const first = [...years].sort((a, b) => a - b)[0] + '-01';
  let running = base;
  for (const [k, b] of buckets) if (k < first) running += delta(b);
  const out = new Map<string, MonthBalance>();
  for (const y of [...years].sort((a, b) => a - b)) {
    for (let m = 1; m <= 12; m++) {
      const key = y + '-' + String(m).padStart(2, '0');
      const b = buckets.get(key) ?? { income: 0, expense: 0, invest: 0, transfers: 0 };
      const opening = running;
      running += delta(b);
      out.set(key, { key, opening, closing: running, income: b.income, expense: b.expense, invest: b.invest, transfers: b.transfers, change: running - opening });
    }
  }
  return out;
}
/** Each account's balance at the end of a month (`monthKey` = YYYY-MM). */
export function accountBalancesAt(txs: Tx[], accounts: Account[], mains: MainCat[], monthKey: string): AccountRow[] {
  const end = monthKey + '-31'; // dates are YYYY-MM-DD strings, so this includes the whole month
  return accountBalances(txs.filter((t) => t.date <= end), accounts, mains);
}
