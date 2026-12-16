// Run: npx tsx scripts/check.ts path/to/Income_Expense_Tracker.xlsx
// Imports the Excel tracker with the app's own importer and prints the numbers the app will show.
import { readFileSync } from 'fs';
import { parseWorkbook, buildWorkbook } from '../src/xlsx';
import { accountBalances, budgetLines, investmentRows, monthlySummary, netWorth, totalIOwe, totalOwed, typeMap, checkTx, yearsIn } from '../src/calc';
import type { Investment, Tx } from '../src/types';

const file = process.argv[2];
if (!file) { console.error('Usage: npx tsx scripts/check.ts path/to/Tracker.xlsx'); process.exit(1); }
const d = parseWorkbook(readFileSync(file).toString('base64'));
const tx: Tx[] = d.tx.map((t, i) => ({ ...t, id: i + 1 }));
const investments: Investment[] = d.investments.map((v, i) => ({ ...v, id: i + 1 }));
console.log('transactions', tx.length, 'skipped rows', d.skipped ?? 0, 'categories', d.mains.length, 'accounts', d.accounts.length, 'investments', investments.length, 'startDate', d.startDate);
if (!tx.length) { console.log('No transactions found - nothing more to check.'); process.exit(0); }

const tm = typeMap(d.mains);
const startBalance = d.accounts.reduce((s, a) => s + a.opening, 0);
const start = d.startDate ?? tx.reduce((a, t) => (t.date < a ? t.date : a), tx[0].date);
const sum = (a: number[]) => a.reduce((x, v) => x + v, 0);
for (const y of yearsIn(tx)) {
  const s = monthlySummary(tx, d.mains, y, startBalance, start);
  console.log(y, 'income', sum(s.income).toFixed(2), 'expense', sum(s.expense).toFixed(2), 'invest', sum(s.invest).toFixed(2), 'open Jan', s.opening[0].toFixed(2), 'close Dec', s.closing[11].toFixed(2));
}
const acc = accountBalances(tx, d.accounts, d.mains);
for (const a of acc) console.log('balance', a.name, a.balance.toFixed(2));
const owed = totalOwed(tx, tm);
console.log('owed to me', owed.toFixed(2));
const inv = investmentRows(tx, investments, d.mains);
console.log('net worth', JSON.stringify(netWorth(acc, inv, owed, totalIOwe(tx, tm))));
const flags: Record<string, number> = {};
for (const t of tx) { const c = checkTx(t, d.mains, d.accounts); if (c) flags[c] = (flags[c] ?? 0) + 1; }
console.log('flags', flags);
const last = tx.reduce((a, t) => (t.date > a ? t.date : a), tx[0].date);
const ly = Number(last.slice(0, 4)), lm = Number(last.slice(5, 7)) - 1;
console.log('budget lines for', last.slice(0, 7), budgetLines(tx, d.mains, d.budgets, ly, lm));

// Round trip through the app's own export
const back = parseWorkbook(buildWorkbook({ tx, mains: d.mains, accounts: d.accounts, investments, budgets: d.budgets, startDate: start }));
const subs = (m: typeof d.mains) => m.reduce((n, x) => n + x.subs.length, 0);
console.log('round trip:', 'tx', back.tx.length, '/', tx.length, '· categories', back.mains.length, '/', d.mains.length, '· subs', subs(back.mains), '/', subs(d.mains),
  '· investments', back.investments.length, '/', investments.length, '· startDate', back.startDate, '/', start);
const byDate = [...tx].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
console.log('round trip first entry equal:', back.tx[0]?.description === byDate[0].description && back.tx[0]?.amount === byDate[0].amount);
