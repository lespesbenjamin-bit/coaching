import type { ImportRow } from './csv';
import type { Club, StoredTournament } from './types';

/** Champs que l'import peut modifier. Un champ corrigé à la main (manual_fields) n'est jamais écrasé. */
export const IMPORTABLE = ['name', 'category', 'event_type', 'age_category', 'club_id', 'start_date', 'end_date', 'start_time', 'registration_deadline',
  'registration_url', 'registration_status', 'entry_fee', 'number_of_pairs', 'description', 'source_url'] as const;
export type Importable = typeof IMPORTABLE[number];

const n = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const clubKey = (name: string | null, city: string | null) => `${n(name)}|${n(city)}`;
const naturalKey = (clubRef: string, r: { category: string; event_type: string; age_category: string | null; start_date: string }) => `${clubRef}|${r.start_date}|${r.category}|${r.event_type}|${r.age_category ?? ''}`;

export type PlanItem = {
  kind: 'create' | 'update' | 'unchanged' | 'skip' | 'cancel'; line: number; name: string; category: string; start_date: string; clubLabel: string;
  existingId?: string; changed: Importable[]; protectedFields: Importable[]; reason?: string; warnings: string[]; row?: ImportRow; newClub?: NewClub;
  values?: Record<string, unknown>;
};
export type NewClub = { name: string; city: string | null; postal_code: string | null; address?: string | null; latitude?: number | null; longitude?: number | null };
export type ImportPlan = { items: PlanItem[]; counts: Record<PlanItem['kind'], number>; newClubs: NewClub[] };

/**
 * Prépare un import sans rien écrire : créations, mises à jour, doublons, annulations.
 * Rapprochement : d'abord (source, identifiant externe), puis même club + date + catégorie + type + âge. Une saisie manuelle n'est jamais écrasée.
 */
export function planImport(input: { source: string; rows: ImportRow[]; existing: StoredTournament[]; clubs: Club[]; today: string; markMissingCancelled?: boolean }): ImportPlan {
  const { source, rows, existing, clubs, today } = input;
  const clubByKey = new Map<string, Club>(); const clubByName = new Map<string, Club[]>();
  for (const c of clubs) { clubByKey.set(clubKey(c.name, c.city), c); (clubByName.get(n(c.name)) ?? clubByName.set(n(c.name), []).get(n(c.name))!).push(c); }
  const byExt = new Map(existing.filter(t => t.source === source && t.external_id).map(t => [t.external_id!, t]));
  const byNat = new Map(existing.map(t => [naturalKey(t.club_id ?? '', t), t]));
  const seenIds = new Set<string>(), seenNat = new Set<string>(), matched = new Set<string>(); const items: PlanItem[] = []; const newClubs = new Map<string, NewClub>();

  for (const r of rows) {
    let club: Club | undefined; let clubRef = ''; let newClub: PlanItem['newClub'];
    if (r.club_name) {
      club = clubByKey.get(clubKey(r.club_name, r.city)) ?? (r.city ? undefined : (clubByName.get(n(r.club_name))?.length === 1 ? clubByName.get(n(r.club_name))![0] : undefined));
      if (club) clubRef = club.id;
      else { newClub = { name: r.club_name, city: r.city, postal_code: r.postal_code, address: r.club_address ?? null, latitude: r.club_lat ?? null, longitude: r.club_lon ?? null }; clubRef = `new:${clubKey(r.club_name, r.city)}`; newClubs.set(clubRef, newClub); }
    }
    const base = { line: r.line, name: r.name, category: r.category, start_date: r.start_date, clubLabel: r.club_name ? `${r.club_name}${r.city ? ` (${r.city})` : ''}` : '—', changed: [] as Importable[], protectedFields: [] as Importable[], warnings: [...r.warnings], row: r };
    if (newClub && newClub.latitude == null) base.warnings.push('Nouveau club créé sans coordonnées GPS : à compléter dans « Clubs » pour la carte et la distance.');
    const nat = naturalKey(clubRef, r);
    if ((r.external_id && seenIds.has(r.external_id)) || seenNat.has(nat)) { items.push({ ...base, kind: 'skip', reason: 'Doublon dans le fichier (même tournoi déjà présent plus haut).' }); continue; }
    if (r.external_id) seenIds.add(r.external_id); seenNat.add(nat);
    const found = (r.external_id ? byExt.get(r.external_id) : undefined) ?? byNat.get(nat);
    const values: Record<string, unknown> = { name: r.name, category: r.category, event_type: r.event_type, age_category: r.age_category, club_id: club?.id ?? null, start_date: r.start_date, end_date: r.end_date,
      start_time: r.start_time, registration_deadline: r.registration_deadline, registration_url: r.registration_url, registration_status: r.registration_status, entry_fee: r.entry_fee,
      number_of_pairs: r.number_of_pairs, description: r.description, source_url: r.source_url };
    if (!found) { items.push({ ...base, kind: 'create', values, newClub }); continue; }
    matched.add(found.id);
    if (found.source === 'manual') { items.push({ ...base, kind: 'skip', existingId: found.id, reason: 'Existe déjà (saisie manuelle) : elle n’est jamais écrasée par un import.' }); continue; }
    const changed: Importable[] = [], protectedFields: Importable[] = [];
    for (const f of IMPORTABLE) {
      if (f === 'club_id' && !club) continue;                                  // club inconnu ou nouveau : on ne touche pas au rattachement existant
      const next = values[f] ?? null, cur = (found as unknown as Record<string, unknown>)[f] ?? null;
      if (next === null || (f === 'registration_status' && next === 'unknown')) continue;   // valeur absente du fichier = « pas d'information » : on n'efface jamais une donnée existante
      if (String(next) === String(cur)) continue;
      if (found.manual_fields.includes(f)) protectedFields.push(f); else changed.push(f);
    }
    items.push({ ...base, kind: changed.length ? 'update' : 'unchanged', existingId: found.id, changed, protectedFields, values, newClub });
  }
  if (input.markMissingCancelled) {
    for (const t of existing) if (t.source === source && !t.is_cancelled && t.start_date >= today && !matched.has(t.id))
      items.push({ kind: 'cancel', line: 0, name: t.name, category: t.category, start_date: t.start_date, clubLabel: '—', existingId: t.id, changed: [], protectedFields: [], warnings: [], reason: 'Absent du fichier : sera marqué annulé.' });
  }
  const counts = { create: 0, update: 0, unchanged: 0, skip: 0, cancel: 0 } as ImportPlan['counts']; for (const i of items) counts[i.kind]++;
  return { items, counts, newClubs: [...newClubs.values()] };
}
