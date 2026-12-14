import { addDays, isoWeekday, startOfWeek } from './dates';
import { haversineKm } from './geo';
import { TOULOUSE } from './geo';
import type { Club, Filters, PublicTournament, Result } from './types';

export const DEFAULT_RADIUS = 50;
export const defaultFilters = (over: Partial<Filters> = {}): Filters => ({
  place: TOULOUSE, radius: DEFAULT_RADIUS, france: false, categories: [], eventTypes: [], ageCategories: [], statuses: [],
  from: '', to: '', preset: '', weekdays: [], slots: [], clubIds: [], departments: [], maxFee: null, sort: 'date', ...over,
});

/** Période choisie : raccourci (aujourd'hui, semaine, week-end, 30 jours) ou dates saisies. null = pas de limite de dates. */
export function resolveRange(f: Pick<Filters, 'preset' | 'from' | 'to'>, today: string): { from: string; to: string } | null {
  switch (f.preset) {
    case 'today': return { from: today, to: today };
    case 'week': { const s = startOfWeek(today); return { from: today, to: addDays(s, 6) }; }
    case 'weekend': { const wd = isoWeekday(today); const sat = wd === 7 ? addDays(today, -1) : addDays(today, 6 - wd); return { from: wd === 7 ? today : sat, to: addDays(sat, 1) }; }
    case '30d': return { from: today, to: addDays(today, 30) };
  }
  if (!f.from && !f.to) return null;
  return { from: f.from || '0000-01-01', to: f.to || '9999-12-31' };
}

const slotOf = (time: string): 'morning' | 'afternoon' | 'evening' => { const h = Number(time.slice(0, 2)); return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'; };
function spans(t: PublicTournament, weekdays: number[]) {                 // un tournoi sur plusieurs jours correspond si l'un de ses jours convient
  const n = Math.min(7, Math.max(0, Math.round((Date.parse(t.end_date) - Date.parse(t.start_date)) / 86400000)));
  for (let i = 0; i <= n; i++) if (weekdays.includes(isoWeekday(addDays(t.start_date, i)))) return true;
  return false;
}

/** Applique tous les filtres combinés. `unlocated` : tournois écartés uniquement parce que leur club n'a pas de coordonnées GPS. */
export function applyFilters(all: PublicTournament[], clubs: Club[], f: Filters, today: string) {
  const byClub = new Map(clubs.map(c => [c.id, c])); const range = resolveRange(f, today);
  const geoOn = !f.france && !!f.place; let unlocated = 0; const items: Result[] = [];
  for (const t of all) {
    if (t.is_cancelled) continue;
    if (t.end_date < today) continue;
    if (range && (t.end_date < range.from || t.start_date > range.to)) continue;
    if (f.categories.length && !f.categories.includes(t.category)) continue;
    if (f.eventTypes.length && !f.eventTypes.includes(t.event_type)) continue;
    if (f.ageCategories.length && !(t.age_category && f.ageCategories.includes(t.age_category))) continue;
    if (f.statuses.length && !f.statuses.includes(t.registration_status)) continue;
    if (f.clubIds.length && !(t.club_id && f.clubIds.includes(t.club_id))) continue;
    const club = t.club_id ? byClub.get(t.club_id) : undefined;
    if (f.departments.length && !(club?.department && f.departments.includes(club.department))) continue;
    if (f.maxFee !== null && !(t.entry_fee !== null && t.entry_fee <= f.maxFee)) continue;   // prix inconnu : on ne devine pas
    if (f.weekdays.length && !spans(t, f.weekdays)) continue;
    if (f.slots.length && !(t.start_time && f.slots.includes(slotOf(t.start_time)))) continue; // horaire inconnu : on ne devine pas
    let distance: number | null = null;
    if (f.place && club && club.latitude !== null && club.longitude !== null) distance = haversineKm(f.place, { lat: club.latitude, lon: club.longitude });
    if (geoOn) { if (distance === null) { unlocated++; continue; } if (distance > f.radius) continue; }
    items.push({ ...t, distance });
  }
  items.sort(f.sort === 'distance' && f.place
    ? (a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9) || a.start_date.localeCompare(b.start_date)
    : (a, b) => a.start_date.localeCompare(b.start_date) || (a.start_time ?? '99:99').localeCompare(b.start_time ?? '99:99') || a.name.localeCompare(b.name));
  return { items, unlocated };
}

/** Nombre de filtres actifs (hors lieu et tri), pour le badge « Filtres (n) ». */
export function activeFilterCount(f: Filters) {
  return [f.categories, f.eventTypes, f.ageCategories, f.statuses, f.weekdays, f.slots, f.clubIds, f.departments].filter(a => a.length).length
    + (f.preset || f.from || f.to ? 1 : 0) + (f.maxFee !== null ? 1 : 0);
}
