import * as SQLite from 'expo-sqlite';
import { CATEGORY_ADDITIONS, DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from './defaults';
import { LENDING_SUBS } from './calc';
import type { Account, BudgetRow, Data, ImportData, Investment, MainCat, NewInvestment, NewRecurring, NewTx, Recurring, Tx, TxType } from './types';

let _db: SQLite.SQLiteDatabase | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS mains(name TEXT PRIMARY KEY, type TEXT NOT NULL, pos INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS subs(main TEXT NOT NULL, name TEXT NOT NULL, pos INTEGER NOT NULL, PRIMARY KEY(main, name));
CREATE TABLE IF NOT EXISTS tx(
  id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, main TEXT NOT NULL, sub TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '', amount REAL NOT NULL, payment TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  share REAL NOT NULL DEFAULT 0, split_with TEXT NOT NULL DEFAULT '', repaid REAL NOT NULL DEFAULT 0,
  account TEXT NOT NULL DEFAULT '', to_account TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS tx_date ON tx(date);
CREATE TABLE IF NOT EXISTS accounts(name TEXT PRIMARY KEY, kind TEXT NOT NULL, opening REAL NOT NULL DEFAULT 0, statement REAL, pos INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS investments(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', held_at TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '', other_invested REAL NOT NULL DEFAULT 0, current_value REAL, value_date TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS budgets(category TEXT PRIMARY KEY, monthly REAL NOT NULL);
CREATE TABLE IF NOT EXISTS recurring(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, main TEXT NOT NULL, sub TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
  amount REAL NOT NULL, payment TEXT NOT NULL DEFAULT '', account TEXT NOT NULL DEFAULT '', to_account TEXT NOT NULL DEFAULT '', day INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

let _opening: Promise<SQLite.SQLiteDatabase> | null = null;
/** Opens the database once; every caller waits until seeding and the category upgrade are finished. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (_db) return Promise.resolve(_db);
  _opening ??= (async () => {
    const db = await SQLite.openDatabaseAsync('expense_tracker.db');
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await db.execAsync(SCHEMA);
    const first = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM mains');
    if (!first || first.n === 0) await seedDefaults(db);
    await upgradeCategories(db);
    _db = db;
    return db;
  })().catch((e) => { _opening = null; throw e; });
  return _opening;
}

const isOther = (n: string) => n.trim().toLowerCase() === 'other';

/** Put `names` into a main's sub-categories, before its "Other", keeping the rest in order. */
async function addSubs(db: SQLite.SQLiteDatabase, main: string, names: string[]) {
  const have = (await db.getAllAsync<{ name: string }>('SELECT name FROM subs WHERE main=? ORDER BY pos', main)).map((r) => r.name);
  const lower = new Set(have.map((n) => n.toLowerCase()));
  const fresh = names.filter((n) => !lower.has(n.toLowerCase()));
  if (!fresh.length) return;
  const order = [...have.filter((n) => !isOther(n)), ...fresh, ...have.filter(isOther)];
  for (const n of fresh) await db.runAsync('INSERT OR IGNORE INTO subs(main, name, pos) VALUES(?,?,0)', main, n);
  let q = 0;
  for (const n of order) await db.runAsync('UPDATE subs SET pos=? WHERE main=? AND name=?', q++, main, n);
}

/**
 * Brings saved categories up to date. Borrowing's two sub-categories are always made present (the I owe total
 * depends on them). Everything else in CATEGORY_ADDITIONS is added once per install, so a category the user
 * deletes later stays deleted.
 */
async function upgradeCategories(db: SQLite.SQLiteDatabase) {
  const mains = await db.getAllAsync<{ name: string; type: string }>('SELECT name, type FROM mains ORDER BY pos');
  const transfer = mains.find((m) => m.name === 'Transfers' && m.type === 'Transfer') ?? mains.find((m) => m.type === 'Transfer');
  const done = Number((await db.getFirstAsync<{ value: string }>("SELECT value FROM meta WHERE key='catAdds'"))?.value ?? 0);
  if (done >= CATEGORY_ADDITIONS.version) {
    if (transfer) await addSubs(db, transfer.name, LENDING_SUBS);
    return;
  }
  await db.withTransactionAsync(async () => {
    if (transfer) await addSubs(db, transfer.name, LENDING_SUBS);
    const names = new Set(mains.map((m) => m.name));
    for (const [main, subs] of Object.entries(CATEGORY_ADDITIONS.subs)) if (names.has(main)) await addSubs(db, main, subs);
    const order = mains.map((m) => m.name);
    for (const m of CATEGORY_ADDITIONS.mains) {
      if (names.has(m.name)) continue;
      await db.runAsync('INSERT INTO mains(name, type, pos) VALUES(?,?,0)', m.name, m.type);
      let q = 0;
      for (const sub of m.subs) await db.runAsync('INSERT OR IGNORE INTO subs(main, name, pos) VALUES(?,?,?)', m.name, sub, q++);
      // after the named main, or else after the last main of the same type, or at the end
      let at = order.indexOf(m.after);
      if (at < 0) at = order.map((n) => mains.find((x) => x.name === n)?.type).lastIndexOf(m.type);
      order.splice(at < 0 ? order.length : at + 1, 0, m.name);
      names.add(m.name);
    }
    let p = 0;
    for (const n of order) await db.runAsync('UPDATE mains SET pos=? WHERE name=?', p++, n);
    await db.runAsync("INSERT INTO meta(key, value) VALUES('catAdds', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", String(CATEGORY_ADDITIONS.version));
  });
}

async function seedDefaults(db: SQLite.SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    await writeCategories(db, DEFAULT_CATEGORIES);
    await db.runAsync("INSERT OR REPLACE INTO meta(key, value) VALUES('catAdds', ?)", String(CATEGORY_ADDITIONS.version));
    let p = 0;
    for (const a of DEFAULT_ACCOUNTS) await db.runAsync('INSERT OR IGNORE INTO accounts(name, kind, opening, statement, pos) VALUES(?,?,?,NULL,?)', a.name, a.kind, a.opening, p++);
  });
}

async function writeCategories(db: SQLite.SQLiteDatabase, mains: MainCat[]) {
  await db.runAsync('DELETE FROM subs');
  await db.runAsync('DELETE FROM mains');
  let p = 0;
  for (const m of mains) {
    await db.runAsync('INSERT INTO mains(name, type, pos) VALUES(?,?,?)', m.name, m.type, p++);
    let q = 0;
    for (const s of m.subs) await db.runAsync('INSERT OR IGNORE INTO subs(main, name, pos) VALUES(?,?,?)', m.name, s, q++);
  }
}

interface TxRow { id: number; date: string; main: string; sub: string; description: string; amount: number; payment: string; notes: string; share: number; split_with: string; repaid: number; account: string; to_account: string }
const toTx = (r: TxRow): Tx => ({ id: r.id, date: r.date, main: r.main, sub: r.sub, description: r.description, amount: r.amount, payment: r.payment, notes: r.notes, share: r.share, splitWith: r.split_with, repaid: r.repaid, account: r.account, toAccount: r.to_account });

export async function loadAll(): Promise<Data> {
  const db = await getDb();
  const mainRows = await db.getAllAsync<{ name: string; type: string }>('SELECT name, type FROM mains ORDER BY pos');
  const subRows = await db.getAllAsync<{ main: string; name: string }>('SELECT main, name FROM subs ORDER BY main, pos');
  const subsBy = new Map<string, string[]>();
  for (const s of subRows) (subsBy.get(s.main) ?? subsBy.set(s.main, []).get(s.main)!).push(s.name);
  const mains: MainCat[] = mainRows.map((m) => ({ name: m.name, type: m.type as TxType, subs: subsBy.get(m.name) ?? [] }));
  const tx = (await db.getAllAsync<TxRow>('SELECT * FROM tx ORDER BY date, id')).map(toTx);
  const accounts = (await db.getAllAsync<{ name: string; kind: string; opening: number; statement: number | null }>('SELECT name, kind, opening, statement FROM accounts ORDER BY pos')) as Account[];
  const investments = (await db.getAllAsync<{ id: number; name: string; category: string; held_at: string; start_date: string; other_invested: number; current_value: number | null; value_date: string; notes: string }>('SELECT * FROM investments ORDER BY id')).map(
    (r): Investment => ({ id: r.id, name: r.name, category: r.category, heldAt: r.held_at, startDate: r.start_date, otherInvested: r.other_invested, currentValue: r.current_value, valueDate: r.value_date, notes: r.notes }),
  );
  const budgets = await db.getAllAsync<BudgetRow>('SELECT category, monthly FROM budgets ORDER BY category');
  const recurring = (await db.getAllAsync<{ id: number; name: string; main: string; sub: string; description: string; amount: number; payment: string; account: string; to_account: string; day: number }>('SELECT * FROM recurring ORDER BY day, id')).map(
    (r): Recurring => ({ id: r.id, name: r.name, main: r.main, sub: r.sub, description: r.description, amount: r.amount, payment: r.payment, account: r.account, toAccount: r.to_account, day: r.day }),
  );
  const meta: Record<string, string> = {};
  for (const m of await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM meta')) meta[m.key] = m.value;
  return { tx, mains, accounts, investments, budgets, recurring, meta };
}

const TX_COLS = '(date, main, sub, description, amount, payment, notes, share, split_with, repaid, account, to_account)';
const txArgs = (t: NewTx) => [t.date, t.main, t.sub, t.description, t.amount, t.payment, t.notes, t.share, t.splitWith, t.repaid, t.account, t.toAccount];

export async function insertTx(t: NewTx): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(`INSERT INTO tx${TX_COLS} VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, txArgs(t));
  return r.lastInsertRowId;
}
/** Put a deleted entry back with its old id (used by Undo). */
export async function restoreTx(t: Tx): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO tx(id, date, main, sub, description, amount, payment, notes, share, split_with, repaid, account, to_account) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', [t.id, ...txArgs(t)]);
}
/** Change only the payment method and/or account of many entries at once, in one transaction. */
export async function patchTx(patches: { id: number; payment?: string; account?: string }[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const p of patches) {
      if (p.payment != null) await db.runAsync('UPDATE tx SET payment=? WHERE id=?', p.payment, p.id);
      if (p.account != null) await db.runAsync('UPDATE tx SET account=? WHERE id=?', p.account, p.id);
    }
  });
}
export async function updateTx(t: Tx): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE tx SET date=?, main=?, sub=?, description=?, amount=?, payment=?, notes=?, share=?, split_with=?, repaid=?, account=?, to_account=? WHERE id=?', [...txArgs(t), t.id]);
}
export async function deleteTx(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM tx WHERE id=?', id);
}
export async function setMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT INTO meta(key, value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, value);
}

export async function saveCategories(mains: MainCat[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => writeCategories(db, mains));
}
/** Rename a main category everywhere it is used. */
export async function renameMain(oldName: string, newName: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE mains SET name=? WHERE name=?', newName, oldName);
    await db.runAsync('UPDATE subs SET main=? WHERE main=?', newName, oldName);
    await db.runAsync('UPDATE tx SET main=? WHERE main=?', newName, oldName);
    await db.runAsync('UPDATE recurring SET main=? WHERE main=?', newName, oldName);
    await db.runAsync('UPDATE budgets SET category=? WHERE category=?', newName, oldName);
  });
}
export async function renameSub(main: string, oldName: string, newName: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE subs SET name=? WHERE main=? AND name=?', newName, main, oldName);
    await db.runAsync('UPDATE tx SET sub=? WHERE main=? AND sub=?', newName, main, oldName);
    await db.runAsync('UPDATE recurring SET sub=? WHERE main=? AND sub=?', newName, main, oldName);
  });
}

export interface SaveAccountsOpts {
  /** An account was renamed: entries and recurring items follow the new name. */
  renamed?: { from: string; to: string };
  /**
   * The default (first) account is about to change. Entries and recurring items with a blank account
   * count in the default account, so they are first given this name explicitly, so they stay where
   * they are and no balance moves.
   */
  pinDefault?: string;
}
/** Saves the account list and the related entry changes in one transaction. */
export async function saveAccounts(accounts: Account[], opts: SaveAccountsOpts = {}): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    if (opts.pinDefault) {
      const notTransfer = "main NOT IN (SELECT name FROM mains WHERE type='Transfer')";
      await db.runAsync(`UPDATE tx SET account=? WHERE account='' AND ${notTransfer}`, opts.pinDefault);
      await db.runAsync(`UPDATE recurring SET account=? WHERE account='' AND ${notTransfer}`, opts.pinDefault);
    }
    await db.runAsync('DELETE FROM accounts');
    let p = 0;
    for (const a of accounts) await db.runAsync('INSERT INTO accounts(name, kind, opening, statement, pos) VALUES(?,?,?,?,?)', a.name, a.kind, a.opening, a.statement, p++);
    const r = opts.renamed;
    if (r && r.from !== r.to) {
      await db.runAsync('UPDATE tx SET account=? WHERE account=?', r.to, r.from);
      await db.runAsync('UPDATE tx SET to_account=? WHERE to_account=?', r.to, r.from);
      await db.runAsync('UPDATE recurring SET account=? WHERE account=?', r.to, r.from);
      await db.runAsync('UPDATE recurring SET to_account=? WHERE to_account=?', r.to, r.from);
    }
  });
}

export async function saveInvestment(i: Investment | (NewInvestment & { id?: undefined })): Promise<void> {
  const db = await getDb();
  const a = [i.name, i.category, i.heldAt, i.startDate, i.otherInvested, i.currentValue, i.valueDate, i.notes];
  if (i.id == null) await db.runAsync('INSERT INTO investments(name, category, held_at, start_date, other_invested, current_value, value_date, notes) VALUES(?,?,?,?,?,?,?,?)', a);
  else await db.runAsync('UPDATE investments SET name=?, category=?, held_at=?, start_date=?, other_invested=?, current_value=?, value_date=?, notes=? WHERE id=?', [...a, i.id]);
}
export async function deleteInvestment(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM investments WHERE id=?', id);
}

export async function saveBudget(category: string, monthly: number): Promise<void> {
  const db = await getDb();
  if (monthly > 0) await db.runAsync('INSERT INTO budgets(category, monthly) VALUES(?,?) ON CONFLICT(category) DO UPDATE SET monthly=excluded.monthly', category, monthly);
  else await db.runAsync('DELETE FROM budgets WHERE category=?', category);
}

export async function saveRecurring(r: Recurring | (NewRecurring & { id?: undefined })): Promise<void> {
  const db = await getDb();
  const a = [r.name, r.main, r.sub, r.description, r.amount, r.payment, r.account, r.toAccount, r.day];
  if (r.id == null) await db.runAsync('INSERT INTO recurring(name, main, sub, description, amount, payment, account, to_account, day) VALUES(?,?,?,?,?,?,?,?,?)', a);
  else await db.runAsync('UPDATE recurring SET name=?, main=?, sub=?, description=?, amount=?, payment=?, account=?, to_account=?, day=? WHERE id=?', [...a, r.id]);
}
export async function deleteRecurring(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM recurring WHERE id=?', id);
}

/** Replace everything (mode "replace") or add only what is new (mode "merge"). Returns the number of transactions added. */
export async function importData(d: ImportData, mode: 'replace' | 'merge'): Promise<number> {
  const db = await getDb();
  let added = 0;
  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      for (const t of ['tx', 'investments', 'budgets', 'accounts', 'subs', 'mains']) await db.runAsync(`DELETE FROM ${t}`);
      await writeCategories(db, d.mains.length ? d.mains : DEFAULT_CATEGORIES);
      let p = 0;
      for (const a of d.accounts) await db.runAsync('INSERT OR IGNORE INTO accounts(name, kind, opening, statement, pos) VALUES(?,?,?,?,?)', a.name, a.kind, a.opening, a.statement, p++);
      if (!d.accounts.length)
        for (const a of DEFAULT_ACCOUNTS) await db.runAsync('INSERT OR IGNORE INTO accounts(name, kind, opening, statement, pos) VALUES(?,?,?,NULL,?)', a.name, a.kind, a.opening, p++);
      for (const i of d.investments) await db.runAsync('INSERT INTO investments(name, category, held_at, start_date, other_invested, current_value, value_date, notes) VALUES(?,?,?,?,?,?,?,?)', [i.name, i.category, i.heldAt, i.startDate, i.otherInvested, i.currentValue, i.valueDate, i.notes]);
      for (const b of d.budgets) await db.runAsync('INSERT OR REPLACE INTO budgets(category, monthly) VALUES(?,?)', b.category, b.monthly);
      if (d.recurring) {
        await db.runAsync('DELETE FROM recurring');
        for (const r of d.recurring)
          await db.runAsync('INSERT INTO recurring(name, main, sub, description, amount, payment, account, to_account, day) VALUES(?,?,?,?,?,?,?,?,?)', [r.name, r.main, r.sub, r.description, r.amount, r.payment, r.account, r.toAccount, r.day]);
      }
      if (d.meta) {
        // App lock belongs to this phone: a backup must not turn it on (or off) here.
        await db.runAsync("DELETE FROM meta WHERE key <> 'lock'");
        for (const [k, v] of Object.entries(d.meta)) if (k !== 'lock') await db.runAsync('INSERT INTO meta(key, value) VALUES(?,?)', k, String(v));
      }
      // an Excel workbook brings its own category list: give it the app's newer categories as well
      if (!d.meta) await db.runAsync("DELETE FROM meta WHERE key='catAdds'");
      if (d.startDate) await db.runAsync("INSERT INTO meta(key, value) VALUES('startDate', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", d.startDate);
      for (const t of d.tx) { await db.runAsync(`INSERT INTO tx${TX_COLS} VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, txArgs(t)); added++; }
    } else {
      // merge: categories/accounts/budgets/investments are added when missing; transactions when no identical one exists
      const mains = await db.getAllAsync<{ name: string }>('SELECT name FROM mains');
      const have = new Set(mains.map((m) => m.name));
      let pos = mains.length;
      for (const m of d.mains) {
        if (!have.has(m.name)) { await db.runAsync('INSERT INTO mains(name, type, pos) VALUES(?,?,?)', m.name, m.type, pos++); have.add(m.name); }
        let q = 1000;
        for (const s of m.subs) await db.runAsync('INSERT OR IGNORE INTO subs(main, name, pos) VALUES(?,?,?)', m.name, s, q++);
      }
      let ap = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM accounts'))?.n ?? 0;
      for (const a of d.accounts) await db.runAsync('INSERT OR IGNORE INTO accounts(name, kind, opening, statement, pos) VALUES(?,?,?,?,?)', a.name, a.kind, a.opening, a.statement, ap++);
      for (const b of d.budgets) await db.runAsync('INSERT OR IGNORE INTO budgets(category, monthly) VALUES(?,?)', b.category, b.monthly);
      const names = new Set((await db.getAllAsync<{ name: string }>('SELECT name FROM investments')).map((r) => r.name.toLowerCase()));
      for (const i of d.investments) if (!names.has(i.name.toLowerCase())) await db.runAsync('INSERT INTO investments(name, category, held_at, start_date, other_invested, current_value, value_date, notes) VALUES(?,?,?,?,?,?,?,?)', [i.name, i.category, i.heldAt, i.startDate, i.otherInvested, i.currentValue, i.valueDate, i.notes]);
      const key = (t: NewTx) => [t.date, t.main, t.sub, t.description.toLowerCase(), t.amount.toFixed(2), t.share.toFixed(2)].join('|');
      const counts = new Map<string, number>();
      for (const r of await db.getAllAsync<TxRow>('SELECT * FROM tx')) { const k = key(toTx(r)); counts.set(k, (counts.get(k) ?? 0) + 1); }
      for (const t of d.tx) {
        const k = key(t);
        const c = counts.get(k) ?? 0;
        if (c > 0) { counts.set(k, c - 1); continue; } // already there (handles genuine repeats one-for-one)
        await db.runAsync(`INSERT INTO tx${TX_COLS} VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, txArgs(t));
        added++;
      }
    }
  });
  await upgradeCategories(db);
  return added;
}

export async function wipeAll(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const t of ['tx', 'investments', 'budgets', 'recurring', 'meta']) await db.runAsync(`DELETE FROM ${t}`);
    await db.runAsync('DELETE FROM accounts');
    await writeCategories(db, DEFAULT_CATEGORIES);
    await db.runAsync("INSERT INTO meta(key, value) VALUES('catAdds', ?)", String(CATEGORY_ADDITIONS.version));
    let p = 0;
    for (const a of DEFAULT_ACCOUNTS) await db.runAsync('INSERT INTO accounts(name, kind, opening, statement, pos) VALUES(?,?,?,NULL,?)', a.name, a.kind, a.opening, p++);
  });
}
