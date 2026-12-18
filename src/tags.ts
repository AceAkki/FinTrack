// Optional tags like #goa-trip, to total one event across categories. Kept as #words at the end of an entry's
// notes, so backups, Excel export and older versions carry them with no change. No React Native imports.
import type { Tx } from './types';

const TAG_RE = /(^|\s)#([0-9A-Za-z_\u00C0-\uFFFF-]+)/g;

/** A tag as stored: lower case, spaces become dashes, nothing but letters, digits, _ and -. */
export function cleanTag(s: string): string {
  return s.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-').replace(/[^0-9A-Za-z_\u00C0-\uFFFF-]/g, '').slice(0, 30);
}
export function tagsOf(notes: string): string[] {
  const out: string[] = [];
  for (const m of notes.matchAll(TAG_RE)) { const t = m[2].toLowerCase(); if (!out.includes(t)) out.push(t); }
  return out;
}
/** Notes without their tags. */
export function stripTags(notes: string): string {
  return notes.replace(TAG_RE, '$1').replace(/[ \t]+/g, ' ').replace(/\s+$/g, '').replace(/^\s+/g, '');
}
/** Notes text with the tags put back at the end. */
export function withTags(notes: string, tags: string[]): string {
  const body = stripTags(notes);
  const t = tags.map(cleanTag).filter(Boolean).map((x) => '#' + x).join(' ');
  return body && t ? body + ' ' + t : body || t;
}
/** Every tag in use, most used first. */
export function allTags(txs: Tx[]): { tag: string; count: number }[] {
  const m = new Map<string, number>();
  for (const t of txs) if (t.notes.includes('#')) for (const g of tagsOf(t.notes)) m.set(g, (m.get(g) ?? 0) + 1);
  return [...m.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
