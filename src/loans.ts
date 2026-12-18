// Loans and EMIs: outstanding balance, EMIs left, and how each EMI splits into interest and principal.
// Kept as JSON in settings (meta.loans). The schedule assumes each EMI is paid on its date (auto-debit);
// "Outstanding (from lender)" lets the user correct it after a part-payment. No React Native imports.

export const LOAN_KINDS = ['Home', 'Personal', 'Vehicle', 'Education', 'Gold', 'Other'] as const;
export type LoanKind = (typeof LOAN_KINDS)[number];

export interface Loan {
  id: string;
  name: string; // "HDFC Home Loan"
  kind: LoanKind;
  principal: number; // amount borrowed
  rate: number; // yearly interest, %
  months: number; // tenure
  firstEmi: string; // YYYY-MM-DD, date of the first EMI
  emi?: number; // the EMI on the lender's schedule, when it differs from the formula
  /** A correction from the lender's statement: outstanding principal as of a date (after a part-payment). */
  adjust?: { date: string; outstanding: number };
}

export function parseLoans(meta: Record<string, string>): Loan[] {
  try {
    const j = JSON.parse(meta.loans || '[]');
    return Array.isArray(j) ? j.filter((l) => l && l.id && l.principal > 0 && l.months > 0 && /^\d{4}-\d{2}-\d{2}$/.test(l.firstEmi)) : [];
  } catch { return []; }
}

/** Standard EMI formula. */
export function emiFor(principal: number, ratePct: number, months: number): number {
  const r = ratePct / 1200;
  if (r <= 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

const p2 = (n: number) => (n < 10 ? '0' + n : '' + n);
const ymd = (d: Date) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
/** The k-th EMI date (0 = first), kept on the same day of the month, moved back in short months. */
export function emiDate(first: string, k: number): string {
  const [y, m, d] = first.split('-').map(Number);
  const dim = new Date(y, m - 1 + k + 1, 0).getDate();
  return ymd(new Date(y, m - 1 + k, Math.min(d, dim)));
}

export interface LoanStatus {
  emi: number;
  paidCount: number; // EMIs whose date has passed
  left: number; // EMIs still to pay
  outstanding: number; // principal still owed today
  principalPaid: number;
  interestPaid: number;
  interestLeft: number; // if the remaining EMIs are paid on schedule
  totalInterest: number; // over the whole loan
  nextDate: string | null;
  next: { interest: number; principal: number } | null; // how the next EMI splits
  endDate: string; // last EMI
  pct: number; // share of the principal repaid, 0..1
}

export function loanStatus(l: Loan, today: string): LoanStatus {
  const r = l.rate / 1200;
  const emi = l.emi && l.emi > 0 ? l.emi : emiFor(l.principal, l.rate, l.months);
  let bal = l.principal, interestPaid = 0, k = 0;
  // the lender's figure replaces the schedule's balance from its date on
  const adj = l.adjust && l.adjust.date <= today ? l.adjust : null;
  let adjusted = false;
  // EMIs already paid (their date is today or earlier)
  for (; k < l.months * 2; k++) {
    const date = emiDate(l.firstEmi, k);
    if (date > today) break;
    if (adj && !adjusted && date > adj.date) { bal = adj.outstanding; adjusted = true; }
    if (bal <= 0.5) break;
    const int = bal * r;
    interestPaid += int;
    bal = Math.max(0, bal - (emi - int));
  }
  if (adj && !adjusted) bal = adj.outstanding;
  const paidCount = k, outstanding = bal;
  // the rest of the schedule from today's balance
  let b = bal, interestLeft = 0, left = 0, next: LoanStatus['next'] = null;
  for (; b > 0.5 && left < 1200; left++) {
    const int = b * r;
    const prin = Math.min(b, emi - int);
    if (prin <= 0) { left = 1200; break; } // EMI below the interest: never repaid
    if (left === 0) next = { interest: int, principal: prin };
    interestLeft += int;
    b -= prin;
  }
  const nextDate = left > 0 ? emiDate(l.firstEmi, paidCount) : null;
  return {
    emi, paidCount, left, outstanding,
    principalPaid: l.principal - outstanding, interestPaid, interestLeft, totalInterest: interestPaid + interestLeft,
    nextDate, next, endDate: emiDate(l.firstEmi, Math.max(0, paidCount + left - 1)),
    pct: l.principal > 0 ? Math.min(1, Math.max(0, (l.principal - outstanding) / l.principal)) : 0,
  };
}

export const totalLoans = (loans: Loan[], today: string) => loans.reduce((a, l) => a + loanStatus(l, today).outstanding, 0);

/** The category an EMI entry goes under, for the matching recurring entry. */
export function emiCategory(kind: LoanKind): { main: string; sub: string } {
  switch (kind) {
    case 'Home': return { main: 'Housing', sub: 'Home Loan EMI' };
    case 'Personal': return { main: 'Loans_Debt', sub: 'Personal Loan EMI' };
    case 'Vehicle': return { main: 'Loans_Debt', sub: 'Vehicle Loan EMI' };
    case 'Education': return { main: 'Loans_Debt', sub: 'Education Loan EMI' };
    case 'Gold': return { main: 'Loans_Debt', sub: 'Gold Loan EMI' };
    default: return { main: 'Loans_Debt', sub: 'Other' };
  }
}
