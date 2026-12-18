// "Safe to spend": money in cash, bank and wallets now, minus what still has to go out before the month ends
// (recurring bills not yet added this month, and unpaid credit card bills due this month), spread over the days left.
// Expected income is not counted until it arrives. No React Native imports.
import { accountBalances, typeMap } from './calc';
import { allCardBills } from './cards';
import type { Account, MainCat, Recurring, Tx } from './types';
import { heldInGoals, savingsByMonth } from './savings';

export interface Outgo { name: string; amount: number; day: number; kind: 'bill' | 'card' }
export interface SafeSpend {
  inHand: number;
  outgoes: Outgo[]; // sorted by day
  committed: number; // bills + card dues
  inGoals: number; // already set aside in savings goals (still in the bank)
  saveTarget: number | null; // this month's savings target
  savedSoFar: number;
  toSave: number; // still to put aside this month
  safe: number; // can be negative: short for this month's bills
  daysLeft: number; // including today
  perDay: number;
  incomeExpected: number; // recurring income not yet received this month (shown, not counted)
}

const p2 = (n: number) => (n < 10 ? '0' + n : '' + n);

export function safeToSpend(txs: Tx[], accounts: Account[], mains: MainCat[], recurring: Recurring[], meta: Record<string, string>, now: Date): SafeSpend {
  const tm = typeMap(mains);
  const y = now.getFullYear(), m = now.getMonth();
  const month = y + '-' + p2(m + 1);
  const dim = new Date(y, m + 1, 0).getDate();
  const daysLeft = dim - now.getDate() + 1;
  const kindOf = new Map(accounts.map((a) => [a.name, a.kind]));
  const def = accounts[0]?.name ?? '';
  const isCard = (name: string) => kindOf.get(name || def) === 'Credit Card';

  const inHand = accountBalances(txs, accounts, mains).filter((a) => a.kind !== 'Credit Card').reduce((a, r) => a + r.balance, 0);

  const cardBills = allCardBills(meta, txs, accounts, mains, now);
  const cardsWithBills = new Set(cardBills.map((b) => b.account));
  const outgoes: Outgo[] = [];
  let incomeExpected = 0;
  for (const r of recurring) {
    const done = txs.some((t) => t.date.startsWith(month) && t.main === r.main && t.description === r.description && t.amount === r.amount);
    if (done) continue;
    const ty = tm.get(r.main);
    if (ty === 'Income') { incomeExpected += r.amount; continue; }
    if (isCard(r.account)) continue; // charged to a card: it shows up in the card bill
    if (ty === 'Transfer') {
      const to = r.toAccount;
      if (to && kindOf.has(to) && !isCard(to)) continue; // between own cash/bank accounts: no money leaves
      if (to && cardsWithBills.has(to)) continue; // card payment: counted from the card bill
    }
    outgoes.push({ name: r.name, amount: r.amount, day: Math.min(Math.max(1, r.day), dim), kind: 'bill' });
  }
  const monthEnd = month + '-' + p2(dim);
  for (const b of cardBills) if (b.due >= 1 && b.dueDate <= monthEnd) outgoes.push({ name: b.account + ' bill', amount: b.due, day: Number(b.dueDate.slice(8, 10)), kind: 'card' });
  outgoes.sort((a, b) => a.day - b.day);

  const committed = outgoes.reduce((a, o) => a + o.amount, 0);
  const today = month + '-' + p2(now.getDate());
  const inGoals = heldInGoals(meta, today);
  const sm = savingsByMonth(txs, mains, meta, y)[m];
  const toSave = sm.target != null ? Math.max(0, sm.target - sm.saved) : 0;
  const safe = inHand - inGoals - committed - toSave;
  return { inHand, outgoes, committed, inGoals, saveTarget: sm.target, savedSoFar: sm.saved, toSave, safe, daysLeft, perDay: safe > 0 ? safe / daysLeft : 0, incomeExpected };
}
