import { z } from 'zod';
import { AGE_CATEGORIES, isKnownCategory } from './categories';
import { isIsoDate } from './dates';
import { toFee, toTime } from './csv';
import type { StoredTournament } from './types';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const blank = <T extends z.ZodTypeAny>(s: T) => z.preprocess(v => (v === undefined || (typeof v === 'string' && v.trim() === '') ? null : v), s.nullable());
const url = z.string().trim().regex(/^https?:\/\/[^\s]+$/i, 'Adresse https:// attendue').max(400);
const day = z.string().trim().refine(isIsoDate, 'Date invalide (AAAA-MM-JJ)');

export const tournamentForm = z.object({
  name: z.string().trim().min(1, 'Le nom est obligatoire').max(160),
  category: z.string().trim().toUpperCase().refine(isKnownCategory, 'Catégorie FFT inconnue'),
  event_type: z.enum(['hommes', 'femmes', 'mixte', 'jeunes'], { message: 'Type d’épreuve invalide' }),
  age_category: blank(z.string().trim().refine(v => AGE_CATEGORIES.includes(v), 'Catégorie d’âge inconnue')),
  club_id: blank(z.string().trim().regex(uuid, 'Club invalide')),
  start_date: day, end_date: blank(day),
  start_time: blank(z.string().trim()).transform((v, ctx) => { if (v === null) return null; const t = toTime(v); if (t === undefined) { ctx.addIssue({ code: 'custom', message: 'Heure invalide (HH:MM)' }); return z.NEVER; } return t; }),
  registration_deadline: blank(day), registration_url: blank(url), source_url: blank(url),
  registration_status: z.enum(['open', 'full', 'waitlist', 'upcoming', 'unknown']).default('unknown'),
  entry_fee: blank(z.string().trim()).transform((v, ctx) => { if (v === null) return null; const f = toFee(v); if (f === undefined) { ctx.addIssue({ code: 'custom', message: 'Prix invalide' }); return z.NEVER; } return f; }),
  number_of_pairs: blank(z.coerce.number().int().min(0).max(500)),
  description: blank(z.string().trim().max(1000)),
  is_published: z.string().optional().transform(v => v === 'on'), is_cancelled: z.string().optional().transform(v => v === 'on'),
}).superRefine((d, ctx) => { if (d.end_date && d.end_date < d.start_date) ctx.addIssue({ code: 'custom', path: ['end_date'], message: 'La date de fin précède la date de début' }); if (d.end_date && d.end_date > addDaysIso(d.start_date, 31)) ctx.addIssue({ code: 'custom', path: ['end_date'], message: 'Un tournoi dure 31 jours au plus' }); });
const addDaysIso = (s: string, n: number) => new Date(Date.parse(`${s}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export type TournamentForm = z.infer<typeof tournamentForm>;

/** Champs réellement modifiés par l'administrateur sur un tournoi importé : ils sont protégés des synchronisations suivantes. */
export const TRACKED = ['name', 'category', 'event_type', 'age_category', 'club_id', 'start_date', 'end_date', 'start_time', 'registration_deadline', 'registration_url', 'registration_status', 'entry_fee', 'number_of_pairs', 'description', 'source_url'] as const;
export function manualDiff(existing: Pick<StoredTournament, 'manual_fields'> & Record<string, unknown>, next: Record<string, unknown>) {
  const changed = TRACKED.filter(f => String(existing[f] ?? '') !== String(next[f] ?? ''));
  return { changed, manual_fields: [...new Set([...(existing.manual_fields ?? []), ...changed])] };
}

export const clubForm = z.object({
  name: z.string().trim().min(1, 'Le nom du club est obligatoire').max(120),
  address: blank(z.string().trim().max(200)), city: blank(z.string().trim().max(80)),
  postal_code: blank(z.string().trim().regex(/^\d{5}$/, 'Code postal à 5 chiffres')),
  department: blank(z.string().trim().regex(/^(2A|2B|\d{2,3})$/i, 'Département invalide (ex. 31)')),
  latitude: blank(z.string().trim().transform(v => Number(v.replace(',', '.'))).refine(n => Number.isFinite(n) && n >= -90 && n <= 90, 'Latitude invalide')),
  longitude: blank(z.string().trim().transform(v => Number(v.replace(',', '.'))).refine(n => Number.isFinite(n) && n >= -180 && n <= 180, 'Longitude invalide')),
  website: blank(url),
}).superRefine((d, ctx) => { if ((d.latitude === null) !== (d.longitude === null)) ctx.addIssue({ code: 'custom', path: ['latitude'], message: 'Renseigne la latitude ET la longitude, ou aucune des deux' }); });
