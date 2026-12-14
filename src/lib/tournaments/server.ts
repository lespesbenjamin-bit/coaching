import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { supabaseUrl } from '@/lib/supabase/url';
import { addDays, parisToday } from './dates';
import { demoData } from './demo';
import type { Club, ExplorerData, PublicTournament, RegistrationStatus, EventType } from './types';

/** Lecture publique : clé « anon » + politiques RLS (seuls les tournois publiés sont visibles). Aucune clé privée n'est utilisée ici. */
function publicClient() {
  const url = supabaseUrl(), key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}
export const TOURNAMENT_COLUMNS = 'id,external_id,source,source_url,name,category,event_type,age_category,club_id,start_date,end_date,start_time,registration_deadline,registration_url,registration_status,entry_fee,number_of_pairs,description,last_synced_at,updated_at,is_cancelled';
const CLUB_COLUMNS = 'id,name,address,city,postal_code,department,latitude,longitude,website';

type Raw = Record<string, unknown>;
export function toPublic(r: Raw): PublicTournament {
  return {
    id: String(r.id), external_id: (r.external_id as string) ?? null, source: String(r.source), source_url: (r.source_url as string) ?? null, name: String(r.name), category: String(r.category),
    event_type: r.event_type as EventType, age_category: (r.age_category as string) ?? null, club_id: (r.club_id as string) ?? null, start_date: String(r.start_date), end_date: String(r.end_date),
    start_time: r.start_time ? String(r.start_time).slice(0, 5) : null, registration_deadline: (r.registration_deadline as string) ?? null, registration_url: (r.registration_url as string) ?? null,
    registration_status: ((r.registration_status as RegistrationStatus) ?? 'unknown'), entry_fee: r.entry_fee === null || r.entry_fee === undefined ? null : Number(r.entry_fee),
    number_of_pairs: (r.number_of_pairs as number) ?? null, description: (r.description as string) ?? null, last_synced_at: (r.last_synced_at as string) ?? null,
    updated_at: (r.updated_at as string) ?? null, is_cancelled: Boolean(r.is_cancelled),
  };
}
const toClub = (r: Raw): Club => ({ id: String(r.id), name: String(r.name), address: (r.address as string) ?? null, city: (r.city as string) ?? null, postal_code: (r.postal_code as string) ?? null,
  department: (r.department as string) ?? null, latitude: r.latitude === null ? null : Number(r.latitude), longitude: r.longitude === null ? null : Number(r.longitude), website: (r.website as string) ?? null });

/** Tous les tournois publiés à venir (13 mois), avec leurs clubs. Mode démo : jeu fictif, sans accès à la base. */
export async function loadExplorerData(opts: { demo?: boolean } = {}): Promise<ExplorerData & { unavailable?: boolean }> {
  const today = parisToday();
  if (opts.demo) return { ...demoData(today), demo: true, today };
  const db = publicClient(); if (!db) return { clubs: [], tournaments: [], demo: false, today, unavailable: true };
  try {
    const rows: Raw[] = [];
    for (let from = 0; from < 5000; from += 1000) {                          // pagination : Supabase renvoie 1 000 lignes au plus par requête
      const { data, error } = await db.from('tournament_events').select(TOURNAMENT_COLUMNS).gte('end_date', today).lte('start_date', addDays(today, 400)).order('start_date').range(from, from + 999);
      if (error) throw error; rows.push(...(data as Raw[])); if (!data || data.length < 1000) break;
    }
    const ids = [...new Set(rows.map(r => r.club_id as string).filter(Boolean))];
    const clubs: Raw[] = [];
    for (let i = 0; i < ids.length; i += 200) { const { data, error } = await db.from('tournament_clubs').select(CLUB_COLUMNS).in('id', ids.slice(i, i + 200)); if (error) throw error; clubs.push(...(data as Raw[])); }
    return { clubs: clubs.map(toClub), tournaments: rows.map(toPublic), demo: false, today };
  } catch { return { clubs: [], tournaments: [], demo: false, today, unavailable: true }; }
}

export async function loadTournament(id: string): Promise<{ tournament: PublicTournament; club: Club | null } | null> {
  if (id.startsWith('demo-')) { const d = demoData(parisToday()); const t = d.tournaments.find(x => x.id === id); return t ? { tournament: t, club: d.clubs.find(c => c.id === t.club_id) ?? null } : null; }
  const db = publicClient(); if (!db || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db.from('tournament_events').select(TOURNAMENT_COLUMNS).eq('id', id).maybeSingle(); if (!data) return null;
  const t = toPublic(data as Raw); let club: Club | null = null;
  if (t.club_id) { const { data: c } = await db.from('tournament_clubs').select(CLUB_COLUMNS).eq('id', t.club_id).maybeSingle(); club = c ? toClub(c as Raw) : null; }
  return { tournament: t, club };
}
