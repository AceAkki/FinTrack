// Pure Excel <-> app data conversion (no React Native imports, so it can be tested in Node).
import * as XLSX from 'xlsx';
import type { Account, BudgetRow, ImportData, Investment, MainCat, NewInvestment, NewTx, Tx, TxType } from './types';
import { TX_TYPES } from './types';

type Cell = string | number | boolean | Date | null | undefined;

const p2 = (n: number) => (n < 10 ? '0' + n : '' + n);
const MON: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** Excel serial number / text / Date -> YYYY-MM-DD ('' if not a date). */
export function toYmd(v: Cell): string {
  if (v == null || v === '') return '';
  if (typeof v === 'number') {
    const d = XLSX.SSF.parse_date_code(v);
    return d ? d.y + '-' + p2(d.m) + '-' + p2(d.d) : '';
  }
  if (v instanceof Date) return v.getFullYear() + '-' + p2(v.getMonth() + 1) + '-' + p2(v.getDate());
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return m[1] + '-' + p2(+m[2]) + '-' + p2(+m[3]);
  m = /^(\d{1,2})[-\/ ]([A-Za-z]{3})[a-z]*[-\/ ,]*(\d{4})$/.exec(s);
  if (m && MON[m[2].toLowerCase()]) return m[3] + '-' + p2(MON[m[2].toLowerCase()]) + '-' + p2(+m[1]);
  m = /^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/.exec(s);
  if (m) return m[3] + '-' + p2(+m[2]) + '-' + p2(+m[1]);
  return '';
}
const str = (v: Cell) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
const numOr0 = (v: Cell) => (typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && isFinite(Number(v.replace(/,/g, ''))) ? Number(v.replace(/,/g, '')) : 0);
const numOrNull = (v: Cell) => (v == null || v === '' ? null : numOr0(v));
/** Amount cell -> number, or null when it cannot be read. Text amounts such as "1,200", "₹ 1,200.50" or "(500)" are accepted. */
export function parseAmount(v: Cell): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let t = v.trim().replace(/^(₹|rs\.?|inr)\s*/i, '').replace(/[,\s]/g, '');
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const x = Number(t);
  return isFinite(x) ? (neg ? -x : x) : null;
}

/** Sheet this app adds to its own export, so a re-import can read it without the tracker workbook's size limits. */
const APP_SHEET = 'ExpenseTrackerApp';

function rowsOf(wb: XLSX.WorkBook, name: string): Cell[][] {
  const ws = wb.Sheets[name];
  if (!ws) return [];
  return XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: null });
}

const norm = (v: Cell) => str(v).toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
/** Finds the header row (first cell equals one of `first`) and maps normalised header text -> column index. */
function headerMap(rows: Cell[][], first: string[], scan = 12): { at: number; col: Record<string, number> } | null {
  for (let i = 0; i < Math.min(rows.length, scan); i++) {
    if (first.includes(norm(rows[i]?.[0]))) {
      const col: Record<string, number> = {};
      (rows[i] as Cell[]).forEach((h, j) => {
        const k = norm(h);
        if (k && !(k in col)) col[k] = j;
      });
      return { at: i, col };
    }
  }
  return null;
}
const pick = (r: Cell[], col: Record<string, number>, ...names: string[]): Cell => {
  for (const n of names) if (n in col) return r[col[n]];
  return null;
};

/** Reads the Excel tracker (or this app's own export) from a base64 string. Columns are found by header name. */
export function parseWorkbook(b64: string): ImportData {
  const wb = XLSX.read(b64, { type: 'base64', cellDates: false });
  // --- Categories: row1 = main names, row2 = types, rows 4.. = sub categories
  const mains: MainCat[] = [];
  const cat = rowsOf(wb, 'Categories');
  // The tracker workbook keeps main categories in A..AZ and sub categories in rows 4..43 (other things may sit
  // beyond that); the app's own export has no such limits.
  const ownExport = !!wb.Sheets[APP_SHEET];
  const maxCols = ownExport ? Math.max(0, ...cat.slice(0, 2).map((r) => r?.length ?? 0)) : 52;
  const maxRows = ownExport ? cat.length : 43;
  if (cat.length >= 2) {
    for (let j = 0; j < maxCols; j++) {
      const name = str(cat[0]?.[j]);
      if (!name) continue;
      const t = str(cat[1]?.[j]) as TxType;
      const subs: string[] = [];
      for (let i = 3; i < Math.min(cat.length, maxRows); i++) {
        const s = str(cat[i]?.[j]);
        if (s) subs.push(s);
      }
      mains.push({ name, type: TX_TYPES.includes(t) ? t : 'Expense', subs });
    }
  }
  // --- Accounts
  const acc = rowsOf(wb, 'Accounts');
  const accounts: Account[] = [];
  let startDate: string | null = null;
  for (const r of acc.slice(0, 12)) if (norm(r?.[0]) === 'tracking start date') startDate = toYmd(r[1]) || null;
  const ah = headerMap(acc, ['account name']);
  if (ah) {
    for (let i = ah.at + 1; i < acc.length; i++) {
      const r = acc[i];
      const name = str(r?.[ah.col['account name']]);
      if (!name || name.toLowerCase() === 'total') break;
      accounts.push({
        name,
        kind: str(pick(r, ah.col, 'kind')) || 'Bank',
        opening: numOr0(pick(r, ah.col, 'opening balance')),
        statement: numOrNull(pick(r, ah.col, 'statement balance')),
      });
    }
  }
  // --- Transactions
  const tx: NewTx[] = [];
  let skipped = 0;
  const tr = rowsOf(wb, 'Transactions');
  const th = headerMap(tr, ['date']);
  if (th) {
    const c = th.col;
    for (let i = th.at + 1; i < tr.length; i++) {
      const r = tr[i];
      if (!r) continue;
      const date = toYmd(pick(r, c, 'date'));
      if (!date) continue;
      const amount = parseAmount(pick(r, c, 'amount'));
      if (amount == null) {
        // a dated row with something in it but no readable amount: report it instead of dropping it silently
        if (str(pick(r, c, 'main category')) || str(pick(r, c, 'description')) || str(pick(r, c, 'amount'))) skipped++;
        continue;
      }
      tx.push({
        date,
        main: str(pick(r, c, 'main category')),
        sub: str(pick(r, c, 'sub category')),
        description: str(pick(r, c, 'description')),
        amount,
        payment: str(pick(r, c, 'payment method')),
        notes: str(pick(r, c, 'notes')),
        share: numOr0(pick(r, c, "others' share")),
        splitWith: str(pick(r, c, 'split with')),
        repaid: numOr0(pick(r, c, 'repaid')),
        account: str(pick(r, c, 'account')),
        toAccount: str(pick(r, c, 'to account')),
      });
    }
  }
  // --- Investments
  const investments: NewInvestment[] = [];
  const iv = rowsOf(wb, 'Investments');
  const ih = headerMap(iv, ['investment name']);
  if (ih) {
    const c = ih.col;
    for (let i = ih.at + 1; i < iv.length; i++) {
      const r = iv[i];
      const name = str(pick(r ?? [], c, 'investment name'));
      if (!name || name.toLowerCase() === 'total') continue;
      investments.push({
        name,
        category: str(pick(r, c, 'category')),
        heldAt: str(pick(r, c, 'held at')),
        startDate: toYmd(pick(r, c, 'start date')),
        otherInvested: numOr0(pick(r, c, 'other invested')),
        currentValue: numOrNull(pick(r, c, 'current value')),
        valueDate: toYmd(pick(r, c, 'value as on')),
        notes: str(pick(r, c, 'notes')),
      });
    }
  }
  // --- Budget
  const budgets: BudgetRow[] = [];
  const bd = rowsOf(wb, 'Budget');
  const bh = headerMap(bd, ['expense category', 'category']);
  if (bh) {
    for (let i = bh.at + 1; i < bd.length; i++) {
      const r = bd[i];
      const category = str(r?.[0]);
      const monthly = numOr0(pick(r ?? [], bh.col, 'monthly budget'));
      if (category && category.toLowerCase() !== 'total' && monthly > 0) budgets.push({ category, monthly });
    }
  }
  return { tx, mains, accounts, investments, budgets, startDate, skipped };
}

const serial = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000);
};
function dateCol(ws: XLSX.WorkSheet, col: number, fromRow: number, toRow: number) {
  for (let r = fromRow; r <= toRow; r++) {
    const c = ws[XLSX.utils.encode_cell({ r, c: col })];
    if (c && typeof c.v === 'number') c.z = 'dd-mmm-yyyy';
  }
}

/**
 * Builds an .xlsx (base64). Transactions columns A..J are in the same order as the
 * Excel tracker, then Account and To Account, so you can paste A..J into A and K..L into O..P.
 */
export function buildWorkbook(d: { tx: Tx[]; mains: MainCat[]; accounts: Account[]; investments: Investment[]; budgets: BudgetRow[]; startDate?: string }): string {
  const wb = XLSX.utils.book_new();
  const txRows: Cell[][] = [['Date', 'Main Category', 'Sub Category', 'Description', 'Amount', 'Payment Method', 'Notes', "Others' Share", 'Split With', 'Repaid', 'Account', 'To Account']];
  const sorted = [...d.tx].sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
  for (const t of sorted)
    txRows.push([serial(t.date), t.main, t.sub, t.description, t.amount, t.payment, t.notes, t.share || null, t.splitWith, t.repaid || null, t.account, t.toAccount]);
  const wsT = XLSX.utils.aoa_to_sheet(txRows);
  dateCol(wsT, 0, 1, txRows.length - 1);
  wsT['!cols'] = [14, 22, 28, 32, 12, 16, 30, 12, 18, 10, 16, 16].map((wch) => ({ wch }));
  XLSX.utils.book_append_sheet(wb, wsT, 'Transactions');

  const maxSubs = Math.max(0, ...d.mains.map((m) => m.subs.length));
  const catRows: Cell[][] = [d.mains.map((m) => m.name), d.mains.map((m) => m.type), []];
  for (let i = 0; i < maxSubs; i++) catRows.push(d.mains.map((m) => m.subs[i] ?? null));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(catRows), 'Categories');

  // Tracking start date sits above the table, where the importer looks for it (opening balances are as of this date).
  const accRows: Cell[][] = [];
  if (d.startDate) accRows.push(['Tracking Start Date', serial(d.startDate)], []);
  const accHead = accRows.length;
  accRows.push(['Account Name', 'Kind', 'Opening Balance', 'Statement Balance']);
  for (const a of d.accounts) accRows.push([a.name, a.kind, a.opening, a.statement]);
  const wsA = XLSX.utils.aoa_to_sheet(accRows);
  if (accHead) dateCol(wsA, 1, 0, 0);
  XLSX.utils.book_append_sheet(wb, wsA, 'Accounts');

  const invRows: Cell[][] = [['Investment Name', 'Category', 'Held At', 'Start Date', 'Other Invested', 'Current Value', 'Value As On', 'Notes']];
  for (const i of d.investments)
    invRows.push([i.name, i.category, i.heldAt, i.startDate ? serial(i.startDate) : null, i.otherInvested, i.currentValue, i.valueDate ? serial(i.valueDate) : null, i.notes]);
  const wsI = XLSX.utils.aoa_to_sheet(invRows);
  dateCol(wsI, 3, 1, invRows.length - 1);
  dateCol(wsI, 6, 1, invRows.length - 1);
  XLSX.utils.book_append_sheet(wb, wsI, 'Investments');

  const budRows: Cell[][] = [['Category', 'Monthly Budget']];
  for (const b of d.budgets) budRows.push([b.category, b.monthly]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(budRows), 'Budget');

  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Exported by Expense Tracker. Keep this sheet so a re-import reads every category.']]), APP_SHEET);
  wb.Workbook = { ...(wb.Workbook ?? {}), Sheets: wb.SheetNames.map((name) => ({ name, Hidden: name === APP_SHEET ? 1 : 0 })) };
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
}
