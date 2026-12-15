// Understands amounts and dates typed into the search box ("over 5000", "last 90 days", "4 may 2024").
// Pure (no React Native imports), so it can be tested in Node.
import type { Tx } from './types';

export type Filter =
  | { type: 'amt'; op: 'gt' | 'gte' | 'lt' | 'lte' | 'eq'; a: number }
  | { type: 'between'; a: number; b: number }
  | { type: 'range'; from: string; to: string }
  | { type: 'md'; m: number; d: number };
export interface Chip { label: string; raw: string; filter: Filter }
export interface Parsed { text: string; chips: Chip[] }

const p2 = (n: number) => (n < 10 ? '0' + n : '' + n);
const ymd = (d: Date) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const monIdx = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());
const NUM = '₹?\\s?(\\d[\\d,]*(?:\\.\\d+)?)(?:\\s?(k|lakhs?|l)(?![a-z]))?';
const val = (n: string, suf?: string) => {
  const x = parseFloat(n.replace(/,/g, ''));
  const s = (suf || '').toLowerCase();
  return s === 'k' ? x * 1000 : s === 'l' || s.startsWith('lakh') ? x * 100000 : x;
};
const money = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const monthRange = (y: number, m0: number) => ({ from: y + '-' + p2(m0 + 1) + '-01', to: ymd(new Date(y, m0 + 1, 0)) });
const fmtDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return d + ' ' + MONTH_FULL[m - 1].slice(0, 3) + ' ' + y; };

type Rule = { re: RegExp; make: (m: RegExpExecArray, today: Date) => { label: string; filter: Filter } | null };

const RULES: Rule[] = [
  { re: new RegExp('\\bbetween\\s+' + NUM + '\\s+(?:and|to)\\s+' + NUM + '(?![\\d])', 'i'),
    make: (m) => { const a = val(m[1], m[2]), b = val(m[3], m[4]); return { label: money(Math.min(a, b)) + ' to ' + money(Math.max(a, b)), filter: { type: 'between', a: Math.min(a, b), b: Math.max(a, b) } }; } },
  { re: new RegExp('(?:\\b(?:at least|minimum|min)\\s+|>=\\s*)' + NUM + '(?![\\d])', 'i'),
    make: (m) => { const a = val(m[1], m[2]); return { label: 'At least ' + money(a), filter: { type: 'amt', op: 'gte', a } }; } },
  { re: new RegExp('(?:\\b(?:at most|maximum|max)\\s+|<=\\s*)' + NUM + '(?![\\d])', 'i'),
    make: (m) => { const a = val(m[1], m[2]); return { label: 'At most ' + money(a), filter: { type: 'amt', op: 'lte', a } }; } },
  { re: new RegExp('(?:\\b(?:over|above|more than|greater than|bigger than)\\s+|>\\s*)' + NUM + '(?![\\d])', 'i'),
    make: (m) => { const a = val(m[1], m[2]); return { label: 'Over ' + money(a), filter: { type: 'amt', op: 'gt', a } }; } },
  { re: new RegExp('(?:\\b(?:under|below|less than|smaller than|cheaper than)\\s+|<\\s*)' + NUM + '(?![\\d])', 'i'),
    make: (m) => { const a = val(m[1], m[2]); return { label: 'Under ' + money(a), filter: { type: 'amt', op: 'lt', a } }; } },
  // relative periods
  { re: /\b(?:last|past|previous)\s+(\d{1,4})\s+(day|days|week|weeks|month|months)\b/i,
    make: (m, t) => {
      const n = +m[1]; if (n < 1) return null;
      const u = m[2].toLowerCase();
      const from = u.startsWith('day') ? addDays(t, -(n - 1)) : u.startsWith('week') ? addDays(t, -(n * 7 - 1)) : addDays(new Date(t.getFullYear(), t.getMonth() - n, t.getDate()), 1);
      return { label: 'Last ' + n + ' ' + (n === 1 ? u.replace(/s$/, '') : u.replace(/s?$/, 's')), filter: { type: 'range', from: ymd(from), to: ymd(t) } };
    } },
  { re: /\blast month\b/i, make: (_m, t) => ({ label: 'Last month', filter: { type: 'range', ...monthRange(t.getFullYear(), t.getMonth() - 1) } }) },
  { re: /\bthis month\b/i, make: (_m, t) => ({ label: 'This month', filter: { type: 'range', ...monthRange(t.getFullYear(), t.getMonth()) } }) },
  { re: /\blast week\b/i, make: (_m, t) => { const mon = addDays(t, -((t.getDay() + 6) % 7) - 7); return { label: 'Last week', filter: { type: 'range', from: ymd(mon), to: ymd(addDays(mon, 6)) } }; } },
  { re: /\bthis week\b/i, make: (_m, t) => ({ label: 'This week', filter: { type: 'range', from: ymd(addDays(t, -((t.getDay() + 6) % 7))), to: ymd(t) } }) },
  { re: /\blast year\b/i, make: (_m, t) => ({ label: String(t.getFullYear() - 1), filter: { type: 'range', from: (t.getFullYear() - 1) + '-01-01', to: (t.getFullYear() - 1) + '-12-31' } }) },
  { re: /\bthis year\b/i, make: (_m, t) => ({ label: String(t.getFullYear()), filter: { type: 'range', from: t.getFullYear() + '-01-01', to: t.getFullYear() + '-12-31' } }) },
  { re: /\btoday\b/i, make: (_m, t) => ({ label: 'Today', filter: { type: 'range', from: ymd(t), to: ymd(t) } }) },
  { re: /\byesterday\b/i, make: (_m, t) => { const y = ymd(addDays(t, -1)); return { label: 'Yesterday', filter: { type: 'range', from: y, to: y } }; } },
  // exact dates: 4 may 2024 / 4th may 2024 / may 4 2024 / may 4, 2024
  { re: new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-/,]+' + MON_RE + '[\\s\\-/,]+(\\d{4})\\b', 'i'),
    make: (m) => day(+m[3], monIdx(m[2]), +m[1]) },
  { re: new RegExp('\\b' + MON_RE + '[\\s\\-/,]+(\\d{1,2})(?:st|nd|rd|th)?[\\s,]+(\\d{4})\\b', 'i'),
    make: (m) => day(+m[3], monIdx(m[1]), +m[2]) },
  { re: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/, make: (m) => day(+m[1], +m[2] - 1, +m[3]) },
  { re: /\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})\b/, make: (m) => day(+m[3], +m[2] - 1, +m[1]) },
  // a month of a year: may 2024
  { re: new RegExp('\\b' + MON_RE + '[\\s\\-/,]+(\\d{4})\\b', 'i'),
    make: (m) => { const mi = monIdx(m[1]); return { label: MONTH_FULL[mi] + ' ' + m[2], filter: { type: 'range', ...monthRange(+m[2], mi) } }; } },
  // 4 may (any year)
  { re: new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+' + MON_RE + '\\b', 'i'),
    make: (m) => { const d = +m[1], mi = monIdx(m[2]); return d >= 1 && d <= 31 ? { label: d + ' ' + MONTH_FULL[mi].slice(0, 3) + ' (any year)', filter: { type: 'md', m: mi + 1, d } } : null; } },
  // a bare year (not after a ₹ sign)
  { re: /(?<![₹\d.,])\b(19\d\d|20\d\d)\b(?![.,]?\d)/, make: (m) => ({ label: m[1], filter: { type: 'range', from: m[1] + '-01-01', to: m[1] + '-12-31' } }) },
  // an exact amount: ₹1,500 or a bare number
  { re: /(?<![\d.,/-])(?:₹\s?(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?))(?![\d.,/-])/, make: (m) => { const a = val(m[1] || m[2]); return { label: money(a), filter: { type: 'amt', op: 'eq', a } }; } },
];

function day(y: number, m0: number, d: number): { label: string; filter: Filter } | null {
  const dt = new Date(y, m0, d);
  if (m0 < 0 || dt.getFullYear() !== y || dt.getMonth() !== m0 || dt.getDate() !== d) return null; // 31 Feb etc.
  const s = ymd(dt);
  return { label: fmtDay(s), filter: { type: 'range', from: s, to: s } };
}

/** Splits the typed text into understood filters (chips) and the leftover words for the ordinary text search. */
export function parseQuery(q: string, today: Date = new Date()): Parsed {
  let rest = q;
  const chips: Chip[] = [];
  for (const r of RULES) {
    for (let guard = 0; guard < 4; guard++) {
      const re = new RegExp(r.re.source, r.re.flags.replace('g', ''));
      const m = re.exec(rest);
      if (!m) break;
      const made = r.make(m, today);
      if (!made) break;
      chips.push({ label: made.label, raw: m[0], filter: made.filter });
      rest = rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length);
    }
  }
  return { text: rest.replace(/\s+/g, ' ').trim(), chips };
}

/** Does this entry pass every filter? Amounts match the full amount, or the part you paid (amount − others' share). */
export function passes(t: Tx, filters: Filter[]): boolean {
  for (const f of filters) {
    if (f.type === 'range') { if (t.date < f.from || t.date > f.to) return false; continue; }
    if (f.type === 'md') { if (+t.date.slice(5, 7) !== f.m || +t.date.slice(8, 10) !== f.d) return false; continue; }
    const mine = t.amount - t.share;
    const hit = (x: number) =>
      f.type === 'between' ? x >= f.a - 0.005 && x <= f.b + 0.005
      : f.op === 'gt' ? x > f.a : f.op === 'gte' ? x >= f.a - 0.005 : f.op === 'lt' ? x < f.a : f.op === 'lte' ? x <= f.a + 0.005 : Math.abs(x - f.a) < 0.005;
    // "over" / "at least" look at the full amount; "under" / "at most" need both to fit; exact accepts either
    const ok = f.type === 'amt' && (f.op === 'lt' || f.op === 'lte') ? hit(t.amount) : f.type === 'amt' && f.op === 'eq' ? hit(t.amount) || (t.share > 0 && hit(mine)) : hit(t.amount);
    if (!ok) return false;
  }
  return true;
}

/** Removes the typed words behind a chip, so tapping its × deletes it from the search box. */
export function removeChip(q: string, c: Chip): string {
  const i = q.indexOf(c.raw);
  return (i < 0 ? q : q.slice(0, i) + ' ' + q.slice(i + c.raw.length)).replace(/\s+/g, ' ').trim();
}
