import type { EventType, RegistrationStatus } from './types';

/**
 * Catégories de tournois FFT de padel, avec leur période de validité.
 * Sources : FFT, « Chapitre III – Cahier des charges des tournois » 2026 (P25 à P2000, P1500 inclus, pas de P3000) et
 * mise à jour de juillet 2026 pour l'année sportive 2027 (P25 à P1000, P2000, P3000 ; plus de P1500 : les anciens P1500 deviennent P2000
 * et les anciens P2000 deviennent P3000). La presse situe la bascule au 1er septembre 2026 : à confirmer sur fft.fr.
 * Une catégorie absente de cette liste n'est jamais proposée ni importée.
 */
export type Category = { code: string; label: string; color: string; ink: string; since: string | null; until: string | null };
export const CATEGORIES: Category[] = [
  { code: 'P25', label: 'P25', color: '#9aa0a6', ink: '#0b0d0c', since: null, until: null },          // gris
  { code: 'P50', label: 'P50', color: '#86d6a4', ink: '#0b0d0c', since: null, until: null },          // vert doux
  { code: 'P100', label: 'P100', color: '#4ea5ff', ink: '#0b0d0c', since: null, until: null },       // bleu
  { code: 'P250', label: 'P250', color: '#d9ff3f', ink: '#0b0d0c', since: null, until: null },       // jaune fluo
  { code: 'P500', label: 'P500', color: '#ff9f43', ink: '#0b0d0c', since: null, until: null },       // orange
  { code: 'P1000', label: 'P1000', color: '#a982ff', ink: '#0b0d0c', since: null, until: null },    // violet
  { code: 'P1500', label: 'P1500', color: '#ff5c5c', ink: '#0b0d0c', since: null, until: '2026-08-31' }, // rouge — supprimée à partir de l'année sportive 2027
  { code: 'P2000', label: 'P2000', color: '#ff74b8', ink: '#0b0d0c', since: null, until: null },    // rose
  { code: 'P3000', label: 'P3000', color: '#e8bd4f', ink: '#0b0d0c', since: '2026-09-01', until: null }, // doré — créée pour l'année sportive 2027
];
const BY_CODE = new Map(CATEGORIES.map(c => [c.code, c]));
export const categoryOf = (code: string) => BY_CODE.get(code) ?? null;
export const isKnownCategory = (code: string) => BY_CODE.has(code);
/** La catégorie existe-t-elle à cette date ? (faux pour une catégorie inconnue) */
export function categoryValidOn(code: string, iso: string) {
  const c = BY_CODE.get(code); if (!c) return false;
  return (!c.since || iso >= c.since) && (!c.until || iso <= c.until);
}
/** Catégories proposées dans le filtre : celles en vigueur aujourd'hui, plus celles réellement présentes dans les données. */
export function visibleCategories(today: string, present: Iterable<string>) {
  const seen = new Set(present);
  return CATEGORIES.filter(c => categoryValidOn(c.code, today) || seen.has(c.code));
}

export const EVENT_TYPES: { code: EventType; label: string }[] = [
  { code: 'hommes', label: 'Hommes' }, { code: 'femmes', label: 'Femmes' }, { code: 'mixte', label: 'Mixtes' }, { code: 'jeunes', label: 'Jeunes' },
];
export const eventTypeLabel = (t: string) => EVENT_TYPES.find(e => e.code === t)?.label ?? t;
/** Jeunes (U10 à U18) et seniors plus (+45, +55) tels que prévus au cahier des charges FFT 2027. */
export const AGE_CATEGORIES = ['U10', 'U12', 'U14', 'U16', 'U18', '+45', '+55'];

export const REGISTRATION_STATUSES: { code: RegistrationStatus; label: string }[] = [
  { code: 'open', label: 'Inscriptions ouvertes' }, { code: 'full', label: 'Complet' }, { code: 'waitlist', label: 'Liste d’attente' },
  { code: 'upcoming', label: 'Inscriptions à venir' }, { code: 'unknown', label: 'Statut inconnu' },
];
export const statusLabel = (s: string) => REGISTRATION_STATUSES.find(x => x.code === s)?.label ?? 'Statut inconnu';

/** Régions et départements pour les pages locales. */
export const OCCITANIE_DEPARTMENTS = ['09', '11', '12', '30', '31', '32', '34', '46', '48', '65', '66', '81', '82'];
export const DEPARTMENT_NAMES: Record<string, string> = {
  '09': 'Ariège', '11': 'Aude', '12': 'Aveyron', '30': 'Gard', '31': 'Haute-Garonne', '32': 'Gers', '34': 'Hérault', '46': 'Lot',
  '48': 'Lozère', '65': 'Hautes-Pyrénées', '66': 'Pyrénées-Orientales', '81': 'Tarn', '82': 'Tarn-et-Garonne',
};
