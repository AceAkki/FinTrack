/** Indian digit grouping: 1,23,456.50 */
export function fmt(n: number, dec = 0): string {
  const neg = n < 0 && Math.round(Math.abs(n) * Math.pow(10, dec)) > 0;
  const [i, d] = Math.abs(n).toFixed(dec).split('.');
  let r = i;
  if (i.length > 3) {
    const last3 = i.slice(-3);
    const rest = i.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    r = rest + ',' + last3;
  }
  return (neg ? '-' : '') + r + (d ? '.' + d : '');
}
/** Shows decimals only when the amount has them. */
export function fmtAmt(n: number): string {
  return Math.abs(n - Math.round(n)) < 0.005 ? fmt(Math.round(n)) : fmt(n, 2);
}
export function pct(n: number): string {
  return (n * 100).toFixed(n * 100 < 10 ? 1 : 0) + '%';
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const p2 = (n: number) => (n < 10 ? '0' + n : '' + n);
export function ymd(d: Date): string {
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
}
export function todayYmd(): string {
  return ymd(new Date());
}
export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function monthStart(y: number, m0: number): string {
  return y + '-' + p2(m0 + 1) + '-01';
}
/** Month start of the month after (y, m0). */
export function nextMonthStart(y: number, m0: number): string {
  return m0 === 11 ? monthStart(y + 1, 0) : monthStart(y, m0 + 1);
}
export function prettyDate(s: string): string {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  return d + ' ' + MONTHS[m - 1] + ' ' + y;
}
export function daysBetween(a: string, b: string): number {
  return Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 86400000);
}
export function num(v: string): number {
  const n = parseFloat(v.replace(/,/g, ''));
  return isFinite(n) ? n : 0;
}
