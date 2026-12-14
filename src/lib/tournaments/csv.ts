import { AGE_CATEGORIES, categoryValidOn, isKnownCategory } from './categories';
import { isIsoDate } from './dates';
import type { EventType, RegistrationStatus } from './types';

/** Lecture d'un CSV (virgule, point-virgule ou tabulation ; guillemets ; BOM) → lignes de champs. */
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, ''); const first = t.split(/\r?\n/, 1)[0] ?? '';
  const delim = [';', '\t', ','].map(d => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = []; let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some(x => x.trim() !== '')) rows.push(row);
  return rows;
}

export type ImportRow = {
  line: number; external_id: string | null; name: string; category: string; event_type: EventType; age_category: string | null;
  club_name: string | null; city: string | null; postal_code: string | null; start_date: string; end_date: string; start_time: string | null;
  registration_deadline: string | null; registration_url: string | null; registration_status: RegistrationStatus; entry_fee: number | null;
  number_of_pairs: number | null; description: string | null; source_url: string | null; warnings: string[]; club_lat?: number | null; club_lon?: number | null; club_address?: string | null;
};
export type ParsedCsv = { rows: ImportRow[]; errors: { line: number; message: string }[]; unknownHeaders: string[] };

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const ALIASES: Record<string, string[]> = {
  external_id: ['id', 'id_externe', 'external_id', 'reference', 'ref', 'id_tournoi'], name: ['nom', 'name', 'tournoi', 'intitule', 'libelle', 'nom_du_tournoi'],
  category: ['categorie', 'category', 'niveau', 'p', 'categorie_tournoi'], event_type: ['type', 'type_epreuve', 'epreuve', 'event_type', 'genre', 'type_d_epreuve'],
  age_category: ['age', 'categorie_age', 'categorie_d_age', 'age_category', 'tranche_d_age'], club_name: ['club', 'nom_club', 'club_name', 'club_organisateur'],
  city: ['ville', 'city', 'commune'], postal_code: ['code_postal', 'cp', 'postal_code'],
  start_date: ['date', 'date_debut', 'debut', 'start_date', 'date_de_debut'], end_date: ['date_fin', 'fin', 'end_date', 'date_de_fin'],
  start_time: ['heure', 'heure_debut', 'horaire', 'start_time', 'heure_de_debut'],
  registration_deadline: ['date_limite', 'date_limite_inscription', 'cloture', 'registration_deadline', 'cloture_inscriptions'],
  registration_url: ['lien_inscription', 'url_inscription', 'inscription', 'registration_url', 'lien'],
  registration_status: ['statut', 'statut_inscription', 'registration_status', 'statut_des_inscriptions'], entry_fee: ['prix', 'tarif', 'prix_inscription', 'entry_fee', 'prix_d_inscription'],
  number_of_pairs: ['paires', 'nombre_de_paires', 'nb_paires', 'number_of_pairs', 'nombre_paires'], description: ['description', 'infos', 'informations', 'conditions'],
  source_url: ['url', 'lien_tournoi', 'source_url', 'url_source'],
};
const FIELD_BY_ALIAS = new Map(Object.entries(ALIASES).flatMap(([f, a]) => a.map(x => [x, f] as const)));

const TYPE: Record<string, EventType> = { hommes: 'hommes', homme: 'hommes', messieurs: 'hommes', monsieur: 'hommes', h: 'hommes', m: 'hommes', dames: 'femmes', dame: 'femmes', femmes: 'femmes', femme: 'femmes', f: 'femmes', d: 'femmes', mixte: 'mixte', mixtes: 'mixte', mx: 'mixte', jeunes: 'jeunes', jeune: 'jeunes' };
const STATUS: Record<string, RegistrationStatus> = { ouvert: 'open', ouverts: 'open', ouverte: 'open', ouvertes: 'open', open: 'open', inscriptions_ouvertes: 'open', complet: 'full', full: 'full', fermee: 'full', attente: 'waitlist', liste_d_attente: 'waitlist', waitlist: 'waitlist', a_venir: 'upcoming', bientot: 'upcoming', upcoming: 'upcoming', inscriptions_a_venir: 'upcoming', inconnu: 'unknown', unknown: 'unknown', '': 'unknown' };

export function toIsoDate(v: string): string | null {
  const s = v.trim(); if (!s) return null;
  if (isIsoDate(s)) return s;
  const m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/); if (!m) return null;
  const y = m[3].length === 2 ? `20${m[3]}` : m[3]; const out = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isIsoDate(out) ? out : null;
}
export function toTime(v: string): string | null | undefined {   // undefined = format invalide, null = vide
  const s = v.trim().toLowerCase(); if (!s) return null;
  const m = s.match(/^(\d{1,2})\s*(?:[:h]\s*(\d{2})?)?$/); if (!m) return undefined;
  const h = Number(m[1]), mi = Number(m[2] ?? 0); return h < 24 && mi < 60 ? `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}` : undefined;
}
export const toFee = (v: string): number | null | undefined => {
  const s = v.trim().toLowerCase(); if (!s) return null; if (s === 'gratuit' || s === 'offert') return 0;
  const n = Number(s.replace(/[€\s]|eur(os?)?/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 && n < 10000 ? Math.round(n * 100) / 100 : undefined;
};
export const toCategory = (v: string) => { const s = v.toUpperCase().replace(/\s+/g, ''); return /^\d+$/.test(s) ? `P${s}` : s; };

/** Convertit le CSV en lignes validées. Rien n'est deviné : une valeur illisible devient une erreur de ligne, une valeur absente reste vide. */
export function parseTournamentCsv(text: string): ParsedCsv {
  const table = parseCsv(text); const errors: ParsedCsv['errors'] = []; const rows: ImportRow[] = [];
  if (table.length < 2) return { rows, errors: [{ line: 1, message: 'Le fichier doit contenir une ligne d’en-têtes puis au moins un tournoi.' }], unknownHeaders: [] };
  const heads = table[0].map(h => FIELD_BY_ALIAS.get(norm(h)) ?? null); const unknownHeaders = table[0].filter((_, i) => !heads[i]).map(h => h.trim()).filter(Boolean);
  for (const need of ['name', 'category', 'start_date']) if (!heads.includes(need)) errors.push({ line: 1, message: `Colonne obligatoire absente : ${need === 'name' ? 'nom' : need === 'category' ? 'catégorie' : 'date de début'}.` });
  if (errors.length) return { rows, errors, unknownHeaders };
  for (let r = 1; r < table.length; r++) {
    const line = r + 1, cells: Record<string, string> = {}; heads.forEach((h, i) => { if (h) cells[h] = (table[r][i] ?? '').trim(); });
    const bad = (m: string) => errors.push({ line, message: m }); const warnings: string[] = [];
    const name = cells.name?.slice(0, 160); if (!name) { bad('Nom du tournoi manquant.'); continue; }
    const category = toCategory(cells.category ?? ''); if (!isKnownCategory(category)) { bad(`Catégorie inconnue : « ${cells.category ?? ''} » (attendu : P25, P50, P100, P250, P500, P1000, P2000, P3000).`); continue; }
    const start = toIsoDate(cells.start_date ?? ''); if (!start) { bad(`Date de début illisible : « ${cells.start_date ?? ''} » (format AAAA-MM-JJ ou JJ/MM/AAAA).`); continue; }
    const end = cells.end_date ? toIsoDate(cells.end_date) : start; if (!end) { bad(`Date de fin illisible : « ${cells.end_date} ».`); continue; }
    if (end < start) { bad('La date de fin précède la date de début.'); continue; }
    if (!categoryValidOn(category, start)) warnings.push(`${category} n’existe pas à cette date (règlement FFT) : vérifiez la catégorie.`);
    let type: EventType | undefined; let age = (cells.age_category ?? '').toUpperCase().replace(/\s+/g, '') || null;
    const rawType = norm(cells.event_type ?? '');
    if (rawType) { type = TYPE[rawType]; if (!type && /^u\d{2}$/.test(rawType)) { type = 'jeunes'; age = age ?? rawType.toUpperCase(); } if (!type) { bad(`Type d’épreuve inconnu : « ${cells.event_type} » (hommes, femmes, mixtes, jeunes).`); continue; } }
    else { bad('Type d’épreuve manquant (hommes, femmes, mixtes, jeunes).'); continue; }
    if (age && !AGE_CATEGORIES.includes(age)) { bad(`Catégorie d’âge inconnue : « ${age} » (${AGE_CATEGORIES.join(', ')}).`); continue; }
    const time = toTime(cells.start_time ?? ''); if (time === undefined) { bad(`Heure illisible : « ${cells.start_time} » (format HH:MM).`); continue; }
    const deadline = cells.registration_deadline ? toIsoDate(cells.registration_deadline) : null; if (cells.registration_deadline && !deadline) { bad(`Date limite illisible : « ${cells.registration_deadline} ».`); continue; }
    const status = STATUS[norm(cells.registration_status ?? '')]; if (!status) { bad(`Statut inconnu : « ${cells.registration_status} ».`); continue; }
    const fee = toFee(cells.entry_fee ?? ''); if (fee === undefined) { bad(`Prix illisible : « ${cells.entry_fee} ».`); continue; }
    const pairs = cells.number_of_pairs ? Number(cells.number_of_pairs) : null; if (pairs !== null && !(Number.isInteger(pairs) && pairs >= 0 && pairs <= 500)) { bad(`Nombre de paires invalide : « ${cells.number_of_pairs} ».`); continue; }
    const url = (v?: string) => (v && /^https?:\/\/\S+$/i.test(v) ? v : null);
    if (cells.registration_url && !url(cells.registration_url)) { bad('Lien d’inscription invalide (adresse https:// attendue).'); continue; }
    if (cells.source_url && !url(cells.source_url)) { bad('Lien du tournoi invalide (adresse https:// attendue).'); continue; }
    const cp = cells.postal_code ? cells.postal_code.padStart(5, '0') : null; if (cp && !/^\d{5}$/.test(cp)) { bad(`Code postal invalide : « ${cells.postal_code} ».`); continue; }
    if (!cells.club_name) warnings.push('Aucun club indiqué : le tournoi n’apparaîtra ni sur la carte ni dans la recherche par distance.');
    rows.push({ line, external_id: cells.external_id || null, name, category, event_type: type, age_category: age, club_name: cells.club_name || null, city: cells.city || null, postal_code: cp,
      start_date: start, end_date: end, start_time: time, registration_deadline: deadline, registration_url: url(cells.registration_url), registration_status: status, entry_fee: fee,
      number_of_pairs: pairs, description: cells.description?.slice(0, 1000) || null, source_url: url(cells.source_url), warnings });
  }
  return { rows, errors, unknownHeaders };
}

/** Modèle de fichier à télécharger depuis l'administration. */
export const CSV_TEMPLATE = 'id;nom;categorie;type;age;club;ville;code_postal;date;date_fin;heure;date_limite;lien_inscription;statut;prix;paires;description\n'
  + 'EXEMPLE-1;Exemple de tournoi (à supprimer);P100;hommes;;Nom du club;Toulouse;31000;2027-01-23;2027-01-24;09:00;2027-01-16;https://exemple.fr/inscription;ouvert;25;32;Ligne d’exemple à remplacer\n';
