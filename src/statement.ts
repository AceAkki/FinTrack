// Bank statement reading and matching (no React Native imports, so it can be tested in Node).
import * as XLSX from 'xlsx';
import type { Tx } from './types';
import type { TypeMap } from './calc';
import { parseAmount, toYmd } from './xlsx';

export interface BankLine {
  key: string; // stable id: date|row|amount, used for "ignored" lines
  date: string; // YYYY-MM-DD
  desc: string;
  kind: string; // Tran Type column: UPI, TFR, NEFT, ATM, SBINT ...
  debit: number; // money out (0 if none)
  credit: number; // money in (0 if none)
}
export interface Fill { txId: number; line: BankLine; payment: string; how: 'exact' | 'split' | 'combined' }
export interface MatchResult {
  fills: Fill[]; // entries with no payment method that a bank line explains
  paybacks: { txId: number; line: BankLine }[]; // a deposit equal to the share someone owed
  already: number; // entries that already had a payment method and found their line
  unmatched: BankLine[]; // bank lines no entry explains
}

const cents = (n: number) => Math.round(n * 100);
const low = (v: unknown) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim().toLowerCase());
const text = (v: unknown) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());

/** Reads the first sheet. Finds header rows by name (a statement may repeat them), so extra columns do not matter. */
export function parseStatement(b64: string): BankLine[] {
  const wb = XLSX.read(b64, { type: 'base64', cellDates: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null });
  const out: BankLine[] = [];
  let col: { date: number; desc: number; kind: number; debit: number; credit: number } | null = null;
  rows.forEach((r, i) => {
    const names = r.map(low);
    const find = (...ws: RegExp[]) => names.findIndex((n) => n && ws.some((w) => w.test(n)));
    const date = find(/^(tran(saction)? )?date$/);
    const debit = find(/^(withdrawal|debit|withdrawals|dr)( amt\.?| amount)?$/);
    const credit = find(/^(deposit|credit|deposits|cr)( amt\.?| amount)?$/);
    if (date >= 0 && debit >= 0 && credit >= 0) {
      col = { date, debit, credit, desc: find(/^(particulars|description|narration|details|remarks)$/), kind: find(/^(tran(saction)? )?type$/) };
      return;
    }
    if (!col) return;
    const d = toYmd(r[col.date] as never);
    if (!d) return;
    const dr = parseAmount(r[col.debit] as never) ?? 0;
    const cr = parseAmount(r[col.credit] as never) ?? 0;
    if (!(dr > 0) && !(cr > 0)) return;
    out.push({
      key: d + '|' + (i + 1) + '|' + cents(dr || cr),
      date: d,
      desc: col.desc >= 0 ? text(r[col.desc]) : '',
      kind: col.kind >= 0 ? text(r[col.kind]).toUpperCase() : '',
      debit: dr > 0 ? dr : 0,
      credit: cr > 0 ? cr : 0,
    });
  });
  return out;
}

/** Payment method a bank line implies (blank when unsure). */
export function paymentFor(l: BankLine): string {
  const k = l.kind;
  const d = l.desc.toUpperCase();
  if (k === 'UPI' || d.startsWith('UPI')) return 'UPI / Wallet';
  if (k === 'TFR' || k === 'NEFT' || k === 'IMPS' || k === 'RTGS') return 'Net Banking';
  if (k === 'ATM') return 'Debit Card';
  return '';
}

export function matchStatement(lines: BankLine[], txs: Tx[], tm: TypeMap, statementAccount: string): MatchResult {
  const fills: Fill[] = [];
  const paybacks: MatchResult['paybacks'] = [];
  let already = 0;
  const used = new Set<string>();
  const byDate = new Map<string, BankLine[]>();
  for (const l of lines) { const a = byDate.get(l.date); if (a) a.push(l); else byDate.set(l.date, [l]); }
  const txByDate = new Map<string, Tx[]>();
  for (const t of txs) {
    const ty = tm.get(t.main);
    if (!ty) continue;
    if (t.account && statementAccount && t.account !== statementAccount) continue; // paid from another account
    const a = txByDate.get(t.date); if (a) a.push(t); else txByDate.set(t.date, [t]);
  }

  for (const [date, ls] of byDate) {
    const mine = txByDate.get(date) ?? [];
    const isIn = (t: Tx) => tm.get(t.main) === 'Income';
    const take = (pick: (l: BankLine) => boolean): BankLine | undefined => {
      const l = ls.find((x) => !used.has(x.key) && pick(x));
      if (l) used.add(l.key);
      return l;
    };
    const lineFor = (t: Tx, paid: number): BankLine | undefined =>
      isIn(t)
        ? take((l) => l.credit > 0 && cents(l.credit) === cents(paid))
        : take((l) => l.debit > 0 && cents(l.debit) === cents(paid) && (l.kind !== 'ATM' || tm.get(t.main) === 'Transfer'));

    // 0. entries that already have a payment method use up their own bank line first
    const open: Tx[] = [];
    for (const t of mine) {
      if (t.payment) {
        const l = lineFor(t, t.amount) ?? (t.share > 0 ? lineFor(t, t.amount - t.share) : undefined);
        if (l) already++;
      } else open.push(t);
    }
    const done = new Set<number>();
    const fill = (t: Tx, l: BankLine, how: Fill['how']) => { done.add(t.id); fills.push({ txId: t.id, line: l, payment: paymentFor(l), how }); };
    // 1. the full amount
    for (const t of open) { const l = lineFor(t, t.amount); if (l) fill(t, l, 'exact'); }
    // 2. split bills where only my part left the account
    for (const t of open) {
      if (done.has(t.id) || !(t.share > 0) || isIn(t)) continue;
      const l = lineFor(t, t.amount - t.share);
      if (l) fill(t, l, 'split');
    }
    // 3. one payment covering 2-4 entries of the day, only when exactly one combination fits
    const left = open.filter((t) => !done.has(t.id) && !isIn(t) && tm.get(t.main) !== 'Transfer').slice(0, 12);
    if (left.length >= 2) {
      for (const l of ls) {
        if (used.has(l.key) || !(l.debit > 0) || l.kind === 'ATM') continue;
        const target = cents(l.debit);
        const sols: Tx[][] = [];
        const rec = (start: number, pick: Tx[], sum: number) => {
          if (pick.length >= 2 && sum === target) sols.push([...pick]);
          if (pick.length === 4 || sols.length > 1) return;
          for (let i = start; i < left.length; i++) {
            if (done.has(left[i].id)) continue;
            const v = cents(left[i].amount - left[i].share);
            if (sum + v <= target) rec(i + 1, [...pick, left[i]], sum + v);
          }
        };
        rec(0, [], 0);
        if (sols.length === 1) { used.add(l.key); for (const t of sols[0]) fill(t, l, 'combined'); }
      }
    }
    // 4. a deposit equal to a share somebody owed me: that share was paid back
    for (const t of mine) {
      if (!(t.share > 0) || isIn(t)) continue;
      const l = take((x) => x.credit > 0 && cents(x.credit) === cents(t.share));
      if (l) paybacks.push({ txId: t.id, line: l });
    }
  }
  return { fills, paybacks, already, unmatched: lines.filter((l) => !used.has(l.key)) };
}
