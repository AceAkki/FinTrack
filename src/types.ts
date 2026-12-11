export type TxType = 'Expense' | 'Income' | 'Investment' | 'Transfer';
export const TX_TYPES: TxType[] = ['Expense', 'Income', 'Investment', 'Transfer'];

export interface Tx {
  id: number;
  date: string; // YYYY-MM-DD
  main: string;
  sub: string;
  description: string;
  amount: number; // full amount paid / received / moved
  payment: string;
  notes: string;
  share: number; // Others' Share
  splitWith: string;
  repaid: number;
  account: string; // blank = default account
  toAccount: string; // transfers only
}
export type NewTx = Omit<Tx, 'id'>;

export interface MainCat {
  name: string;
  type: TxType;
  subs: string[];
}
export interface Account {
  name: string;
  kind: string;
  opening: number;
  statement: number | null;
}
export interface Investment {
  id: number;
  name: string;
  category: string;
  heldAt: string;
  startDate: string;
  otherInvested: number;
  currentValue: number | null;
  valueDate: string;
  notes: string;
}
export type NewInvestment = Omit<Investment, 'id'>;
export interface BudgetRow {
  category: string;
  monthly: number;
}
export interface Recurring {
  id: number;
  name: string;
  main: string;
  sub: string;
  description: string;
  amount: number;
  payment: string;
  account: string;
  toAccount: string;
  day: number;
}
export type NewRecurring = Omit<Recurring, 'id'>;

export interface Data {
  tx: Tx[];
  mains: MainCat[];
  accounts: Account[];
  investments: Investment[];
  budgets: BudgetRow[];
  recurring: Recurring[];
  meta: Record<string, string>;
}
/** What an Excel import / JSON backup carries (no ids). */
export interface ImportData {
  tx: NewTx[];
  mains: MainCat[];
  accounts: Account[];
  investments: NewInvestment[];
  budgets: BudgetRow[];
  startDate: string | null;
  /** Backup restore only: replaces the recurring entries (Excel imports leave them alone). */
  recurring?: NewRecurring[];
  /** Backup restore only: replaces the settings, except app lock, which stays as it is on this phone. */
  meta?: Record<string, string>;
  /** Excel import only: rows that have a date but no readable amount, so were left out. */
  skipped?: number;
}
