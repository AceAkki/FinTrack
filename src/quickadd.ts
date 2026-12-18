// Turns a short typed line, such as the reply to the "Log today's spending?" reminder, into an entry:
//   "250 lunch"          -> ₹250, the category last used for "lunch" (or one whose name matches)
//   "1.2k uber to office" -> ₹1,200, Transport › Taxi / Auto (from the everyday-words list below)
//   "+5000 freelance"    -> income
// Words that do not pick the category become the description. No React Native imports, so it can be tested.
import { typeMap } from './calc';
import type { MainCat, NewTx, Tx } from './types';

export type QuickResult = { ok: true; tx: Omit<NewTx, 'date'>; categoryText: string } | { ok: false; error: string };

const norm = (s: string) => s.toLowerCase().replace(/_/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Everyday words that do not name a category. Only used when that category exists in the user's list. */
const KW: [string, string, string][] = [
  ['uber ola rapido taxi cab auto rickshaw', 'Transport', 'Taxi / Auto'],
  ['petrol diesel fuel cng', 'Transport', 'Fuel'],
  ['metro train irctc', 'Transport', 'Train / Metro'],
  ['bus', 'Transport', 'Bus'],
  ['flight indigo airfare', 'Transport', 'Plane'],
  ['parking toll', 'Transport', 'Parking / Toll'],
  ['fastag', 'Transport', 'FASTag Recharge'],
  ['netflix prime hotstar spotify youtube ott jiocinema sonyliv zee5', 'Entertainment', 'Subscriptions / OTT'],
  ['movie pvr inox', 'Entertainment', 'Movies'],
  ['chai tea coffee juice', 'Fast_Food', 'Beverages'],
  ['samosa snack vada pav chips', 'Fast_Food', 'Snacks'],
  ['swiggy zomato', 'Dining_Out', 'Food Delivery'],
  ['milk curd paneer egg', 'Groceries', 'Dairy & Eggs'],
  ['sabzi veggie vegetable', 'Groceries', 'Vegetables'],
  ['fruit', 'Groceries', 'Fruits'],
  ['chicken mutton fish meat', 'Groceries', 'Meat & Fish'],
  ['rice atta dal flour', 'Groceries', 'Grains & Staples'],
  ['blinkit zepto bigbasket instamart dmart grocery kirana', 'Groceries', ''],
  ['electricity bescom', 'Utilities', 'Electricity'],
  ['wifi broadband', 'Utilities', 'Internet'],
  ['recharge jio airtel vi', 'Utilities', 'Mobile / Phone'],
  ['dth tatasky', 'Utilities', 'Cable / DTH'],
  ['cylinder lpg', 'Utilities', 'LPG Cylinder'],
  ['maid cook', 'Household', 'Household Help (Maid / Cook)'],
  ['medicine pharmacy chemist tablet', 'Health', 'Medications'],
  ['doctor clinic', 'Health', 'Doctor Visit'],
  ['salon', 'Lifestyle', 'Salon / Spa'],
  ['clothes shirt jeans tshirt kurta', 'Lifestyle', 'Clothing'],
  ['shoes chappal sandals', 'Lifestyle', 'Footwear'],
  ['amazon flipkart myntra meesho ajio', 'Shopping', 'Online Shopping'],
  ['tip', 'Miscellaneous', 'Tips'],
  ['atm', 'Miscellaneous', 'Cash Withdrawal (Unallocated)'],
];
const KEYWORDS: Record<string, [string, string]> = {};
for (const [ws, m, sb] of KW) for (const w of ws.split(' ')) KEYWORDS[w] = [m, sb];

export function parseQuickAdd(text: string, mains: MainCat[], txs: Tx[]): QuickResult {
  const raw = text.trim().replace(/\s+/g, ' ');
  // the amount can be anywhere: "250 lunch", "lunch 250", "+5000 salary", "1.2k cab"
  const m = /(^|\s)(\+\s?)?₹?\s?(\d[\d,]*(?:\.\d+)?)\s?(k|lakh|l)?(?=\s|$)/i.exec(raw);
  if (!m) return { ok: false, error: 'Add an amount, e.g. 250 lunch' };
  const plus = !!m[2] || /^\+/.test(raw);
  let amount = parseFloat(m[3].replace(/,/g, ''));
  const sx = (m[4] || '').toLowerCase();
  if (sx === 'k') amount *= 1000; else if (sx === 'l' || sx === 'lakh') amount *= 100000;
  amount = Math.round(amount * 100) / 100;
  const rest = (raw.slice(0, m.index) + ' ' + raw.slice(m.index + m[0].length)).replace(/^\s*\+/, '').trim();
  if (!(amount > 0)) return { ok: false, error: 'The amount must be above zero' };

  const type = plus ? 'Income' : 'Expense';
  const tm = typeMap(mains);
  const pool = mains.filter((x) => x.type === type);
  if (!pool.length) return { ok: false, error: 'No ' + type.toLowerCase() + ' categories' };
  const words = norm(rest);

  // 1. the same words used before: reuse that entry's category (latest first)
  let main = '', sub = '', why = '';
  if (words) {
    for (let i = txs.length - 1; i >= 0; i--) {
      const t = txs[i];
      if (tm.get(t.main) !== type) continue;
      const d = norm(t.description);
      if (d && (d === words || (words.length >= 3 && (d.startsWith(words) || words.startsWith(d))))) { main = t.main; sub = t.sub; why = 'used before'; break; }
    }
  }
  const ws = words.split(' ').filter(Boolean);
  // 2. a common word for an everyday spend ("uber", "petrol", "chai", "swiggy")
  if (!main && type === 'Expense') {
    for (const w of ws) {
      const hit = KEYWORDS[w] ?? KEYWORDS[w.replace(/s$/, '')];
      const mc = hit && pool.find((x) => x.name === hit[0]);
      if (mc) { main = mc.name; sub = hit![1] && mc.subs.includes(hit![1]) ? hit![1] : ''; why = 'word'; break; }
    }
  }
  // 3. a word that names a sub-category or category: a whole word ("groceries", "rent"), or the start of one
  //    when at least 4 letters are typed ("vege" -> Vegetables); "cab" must not pick "Cable".
  if (!main) {
    const fits = (name: string, w: string) => norm(name).split(' ').some((p) => p === w || p === w + 's' || p + 's' === w || (w.length >= 4 && p.startsWith(w)));
    outer: for (const w of ws.filter((x) => x.length >= 3 && x !== 'other')) {
      for (const mc of pool) for (const sb of mc.subs) if (sb !== 'Other' && fits(sb, w)) { main = mc.name; sub = sb; why = 'name'; break outer; }
      for (const mc of pool) if (fits(mc.name, w)) { main = mc.name; sub = ''; why = 'name'; break outer; }
    }
  }
  // 4. the category used most in the last 60 days
  if (!main) {
    const since = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
    const count = new Map<string, number>();
    for (const t of txs) if (t.date >= since && tm.get(t.main) === type) count.set(t.main + '\u0000' + t.sub, (count.get(t.main + '\u0000' + t.sub) ?? 0) + 1);
    const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) [main, sub] = best[0].split('\u0000');
    else { main = pool[0].name; sub = ''; }
    why = 'usual';
  }
  const desc = rest.trim().replace(/\s+/g, ' ');
  return {
    ok: true,
    categoryText: main.replace(/_/g, ' ') + (sub ? ' › ' + sub : '') + (why === 'usual' ? ' (your usual)' : ''),
    tx: { main, sub, description: desc ? desc.charAt(0).toUpperCase() + desc.slice(1) : sub || main.replace(/_/g, ' '), amount, payment: '', notes: 'Quick add', share: 0, splitWith: '', repaid: 0, account: '', toAccount: '' },
  };
}
