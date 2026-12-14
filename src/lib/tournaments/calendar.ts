import { addDays, isoWeekday, startOfWeek } from './dates';
import type { Result } from './types';

/** Grille d'un mois (semaines du lundi au dimanche). `key` = AAAA-MM. */
export function monthGrid(key: string): { date: string; inMonth: boolean }[][] {
  const first = `${key}-01`; const start = startOfWeek(first);
  const next = (() => { const [y, m] = key.split('-').map(Number); return `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`; })();
  const last = addDays(next, -1); const weeks: { date: string; inMonth: boolean }[][] = [];
  for (let s = start; s <= last; s = addDays(s, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => { const date = addDays(s, i); return { date, inMonth: date.startsWith(key) }; }));
  return weeks;
}
export const weekOf = (date: string) => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(date), i));

/** Regroupe les tournois par jour (un tournoi de plusieurs jours apparaît chaque jour, 7 jours au plus). */
export function byDay(items: Result[]) {
  const m = new Map<string, Result[]>();
  for (const t of items) {
    const n = Math.min(6, Math.max(0, Math.round((Date.parse(t.end_date) - Date.parse(t.start_date)) / 86400000)));
    for (let i = 0; i <= n; i++) { const k = addDays(t.start_date, i); (m.get(k) ?? m.set(k, []).get(k)!).push(t); }
  }
  return m;
}
export { isoWeekday };
