// Savings goals and the wish list. Both are small lists kept as JSON in the settings table
// (keys "goals" and "wishes"), so they travel with backups and need no database change.

export interface GoalAdd { id: string; date: string; amount: number; note: string } // amount is negative for "take out"
export interface Goal { id: string; name: string; target: number; date: string; color: string; adds: GoalAdd[] }
export type Priority = 'High' | 'Medium' | 'Low';
export interface Wish { id: string; name: string; price: number; note: string; priority: Priority }

export const GOAL_COLORS = ['#4B5BF6', '#12B886', '#F59F00', '#E8590C', '#8A4DF5', '#E64980'];
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

export function parseGoals(meta: Record<string, string>): Goal[] {
  try {
    const j = JSON.parse(meta.goals || '[]');
    if (!Array.isArray(j)) return [];
    return j.filter((g) => g && typeof g === 'object').map((g) => ({
      id: str(g.id) || newId(), name: str(g.name), target: num(g.target), date: str(g.date), color: str(g.color) || GOAL_COLORS[0],
      adds: Array.isArray(g.adds) ? g.adds.map((a: Record<string, unknown>) => ({ id: str(a.id) || newId(), date: str(a.date), amount: num(a.amount), note: str(a.note) })) : [],
    }));
  } catch { return []; }
}
export function parseWishes(meta: Record<string, string>): Wish[] {
  try {
    const j = JSON.parse(meta.wishes || '[]');
    if (!Array.isArray(j)) return [];
    return j.filter((w) => w && typeof w === 'object').map((w) => ({
      id: str(w.id) || newId(), name: str(w.name), price: num(w.price), note: str(w.note),
      priority: w.priority === 'High' || w.priority === 'Low' ? w.priority : 'Medium',
    }));
  } catch { return []; }
}

const dayNo = (ymd: string) => { const [y, m, d] = ymd.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };

export interface GoalInfo { saved: number; left: number; pct: number; done: boolean; daysLeft: number | null; perMonth: number | null; overdue: boolean }
export function goalInfo(g: Goal, today: string): GoalInfo {
  const saved = Math.max(0, g.adds.reduce((a, x) => a + x.amount, 0));
  const left = Math.max(0, g.target - saved);
  const pct = g.target > 0 ? Math.min(1, saved / g.target) : 0;
  const done = g.target > 0 && saved >= g.target - 0.005;
  const daysLeft = g.date ? dayNo(g.date) - dayNo(today) : null;
  const overdue = !done && daysLeft != null && daysLeft < 0;
  const perMonth = !done && daysLeft != null && daysLeft >= 0 ? left / Math.max(1, daysLeft / 30.44) : null;
  return { saved, left, pct, done, daysLeft, perMonth, overdue };
}
export const PRIORITY_ORDER: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };
