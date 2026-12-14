'use server';
import { revalidatePath } from 'next/cache';
import { guard, go } from '@/lib/backoffice';
import { parseTournamentCsv } from '@/lib/tournaments/csv';
import { planImport, type ImportPlan } from '@/lib/tournaments/import-plan';
import { applyPlan, loadForPlan } from '@/lib/tournaments/admin-server';
import { clubForm, manualDiff, tournamentForm } from '@/lib/tournaments/validation';
import { geocodeAddress } from '@/lib/tournaments/geo';
import { parisToday } from '@/lib/campaigns';
import { automaticSources } from '@/lib/tournaments/sources';
import type { StoredTournament } from '@/lib/tournaments/types';

const to = '/admin/tournois';
const MAX_BYTES = 2 * 1024 * 1024;
const done = () => { for (const p of [to, '/tournois-padel', '/tournois-padel-toulouse', '/tournois-padel-occitanie']) revalidatePath(p); };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === 'string'));

export async function saveTournament(fd: FormData) {
  const svc = await guard(); const raw = fields(fd); const id = String(raw.id ?? '');
  const back = id ? `${to}/${id}` : `${to}/nouveau`;
  const p = tournamentForm.safeParse(raw);
  if (!p.success) return go(back, undefined, p.error.issues[0]?.message ?? 'Champs invalides');
  const now = new Date().toISOString(); const v = { ...p.data, end_date: p.data.end_date ?? p.data.start_date };
  if (!id) {
    const { data, error } = await svc.from('tournoi_events').insert({ ...v, source: 'manual', last_synced_at: null }).select('id').single();
    if (error) return go(back, undefined, 'Création impossible (migration 022 appliquée ?).');
    done(); return go(`${to}/${data.id}`, 'Tournoi créé.');
  }
  if (!uuid.test(id)) return go(to, undefined, 'Tournoi introuvable.');
  const { data: cur } = await svc.from('tournoi_events').select('*').eq('id', id).single();
  if (!cur) return go(to, undefined, 'Tournoi introuvable.');
  const ex = cur as StoredTournament;
  // Une correction faite à la main sur un tournoi importé est mémorisée : les imports suivants ne l'écraseront pas.
  const patch: Record<string, unknown> = { ...v, updated_at: now };
  if (ex.source !== 'manual') patch.manual_fields = manualDiff(ex as never, v as never).manual_fields;
  const { error } = await svc.from('tournoi_events').update(patch).eq('id', id);
  if (error) return go(back, undefined, 'Enregistrement impossible.');
  done(); go(back, 'Enregistré.');
}

export async function setPublished(fd: FormData) {
  const svc = await guard(); const id = String(fd.get('id') ?? ''); if (!uuid.test(id)) return go(to, undefined, 'Tournoi introuvable.');
  const { error } = await svc.from('tournoi_events').update({ is_published: fd.get('to') === 'on', updated_at: new Date().toISOString() }).eq('id', id);
  if (error) return go(to, undefined, 'Opération impossible.'); done(); go(to, fd.get('to') === 'on' ? 'Tournoi publié.' : 'Tournoi retiré du site (brouillon).');
}
export async function bulkPublish(fd: FormData) {
  const svc = await guard(); const on = fd.get('to') === 'on';
  const q = svc.from('tournoi_events').update({ is_published: on, updated_at: new Date().toISOString() }).eq('is_published', !on).eq('is_cancelled', false);
  const { error, data } = await (on ? q.gte('start_date', parisToday()) : q).select('id');
  if (error) return go(to, undefined, 'Opération impossible.'); done(); go(to, `${data?.length ?? 0} tournoi(s) ${on ? 'publié(s)' : 'retiré(s) du site'}.`);
}
export async function deleteTournament(fd: FormData) {
  const svc = await guard(); const id = String(fd.get('id') ?? ''); if (!uuid.test(id)) return go(to, undefined, 'Tournoi introuvable.');
  const { error } = await svc.from('tournoi_events').delete().eq('id', id);
  if (error) return go(to, undefined, 'Suppression impossible.'); done(); go(to, 'Tournoi supprimé.');
}

export type Preview = { ok: true; csv: string; fileName: string; source: string; markMissing: boolean; publishNew: boolean; counts: ImportPlan['counts']; newClubs: number; rows: { kind: string; line: number; name: string; category: string; start_date: string; clubLabel: string; changed: string[]; protectedFields: string[]; reason?: string; warnings: string[] }[]; errors: { line: number; message: string }[]; unknownHeaders: string[] } | { ok: false; error: string };

async function planFrom(csv: string, markMissing: boolean) {
  const svc = await guard(); const parsed = parseTournamentCsv(csv); const { existing, clubs } = await loadForPlan(svc);
  return { svc, parsed, plan: planImport({ source: 'csv', rows: parsed.rows, existing, clubs, today: parisToday(), markMissingCancelled: markMissing }) };
}
export async function previewCsv(_prev: Preview | null, fd: FormData): Promise<Preview> {
  try {
    await guard(); const f = fd.get('file'); const pasted = String(fd.get('text') ?? '');
    let csv = pasted, fileName = 'collage.csv';
    if (f instanceof File && f.size > 0) { if (f.size > MAX_BYTES) return { ok: false, error: 'Fichier trop volumineux (2 Mo maximum).' }; csv = await f.text(); fileName = f.name.slice(0, 120); }
    if (!csv.trim()) return { ok: false, error: 'Choisis un fichier CSV ou colle son contenu.' };
    const markMissing = fd.get('markMissing') === 'on', publishNew = fd.get('publishNew') === 'on';
    const { parsed, plan } = await planFrom(csv, markMissing);
    if (!parsed.rows.length) return { ok: false, error: parsed.errors[0]?.message ?? 'Aucune ligne exploitable dans ce fichier.' };
    return { ok: true, csv, fileName, source: 'csv', markMissing, publishNew, counts: plan.counts, newClubs: plan.newClubs.length, errors: parsed.errors.slice(0, 50), unknownHeaders: parsed.unknownHeaders,
      rows: plan.items.slice(0, 400).map(i => ({ kind: i.kind, line: i.line, name: i.name, category: i.category, start_date: i.start_date, clubLabel: i.clubLabel, changed: i.changed, protectedFields: i.protectedFields, reason: i.reason, warnings: i.warnings })) };
  } catch (e) { return { ok: false, error: (e as Error).message || 'Analyse impossible.' }; }
}
/** Le plan est recalculé ici à partir du CSV : rien de ce que le navigateur affiche n'est cru sur parole. */
export async function applyCsv(fd: FormData) {
  const csv = String(fd.get('csv') ?? ''); if (!csv.trim() || csv.length > MAX_BYTES) return go(`${to}/import`, undefined, 'Fichier vide ou trop volumineux.');
  let res; try { const { svc, plan } = await planFrom(csv, fd.get('markMissing') === 'on'); res = await applyPlan(svc, plan, { source: 'csv', trigger: 'admin', publishNew: fd.get('publishNew') === 'on', fileName: String(fd.get('fileName') ?? '').slice(0, 120) }); }
  catch (e) { return go(`${to}/import`, undefined, (e as Error).message); }
  done(); go(`${to}/journal`, `${res.created} créé(s), ${res.updated} mis à jour, ${res.cancelled} annulé(s), ${res.skipped} ignoré(s)${res.errors.length ? ` — ${res.errors.length} erreur(s), voir le journal` : ''}.`);
}

/** Lancement manuel : n'exécute que les sources automatiques activées. Sans source autorisée, l'action le dit clairement et journalise. */
export async function runSync() {
  const svc = await guard(); const sources = automaticSources();
  if (!sources.length) {
    await svc.from('tournoi_sync_logs').insert({ source: 'auto', status: 'skipped', trigger: 'admin', finished_at: new Date().toISOString(), error_details: 'Aucune source automatique autorisée n’est activée : utilisez l’import CSV ou la saisie manuelle.' });
    return go(`${to}/journal`, 'Aucune source automatique n’est activée : rien à synchroniser. Utilisez l’import CSV.');
  }
  let msg = '';
  for (const s of sources) {
    try { const r = await s.fetchAll!(); if (r.diagnostic) await svc.from('tournoi_sync_logs').insert({ source: `${s.id}-champs`, status: 'skipped', trigger: 'admin', finished_at: new Date().toISOString(), error_details: r.diagnostic }); const { existing, clubs } = await loadForPlan(svc); const plan = planImport({ source: s.id, rows: r.rows, existing, clubs, today: parisToday() }); const res = await applyPlan(svc, plan, { source: s.id, trigger: 'admin', publishNew: false }); msg += `${s.label} : ${res.created} créé(s) en brouillon, ${res.updated} mis à jour${r.errors.length ? `, ${r.errors.length} ignoré(s) (catégorie illisible)` : ''}. `; }
    catch (e) { await svc.from('tournoi_sync_logs').insert({ source: s.id, status: 'error', trigger: 'admin', finished_at: new Date().toISOString(), error_details: (e as Error).message.slice(0, 1000) }); msg += `${s.label} : échec. `; }
  }
  done(); go(`${to}/journal`, msg.trim());
}

export async function saveClub(fd: FormData) {
  const svc = await guard(); const raw = fields(fd); const id = String(raw.id ?? '');
  const p = clubForm.safeParse(raw); const back = `${to}/clubs`;
  if (!p.success) return go(back, undefined, p.error.issues[0]?.message ?? 'Champs invalides');
  const v: Record<string, unknown> = { ...p.data };
  if (v.latitude === null && (v.city || v.address)) {            // pas de coordonnées saisies : tentative de géocodage (services publics de l'État)
    const c = await geocodeAddress([v.address, v.postal_code, v.city].filter(Boolean).join(' '));
    if (c) { v.latitude = c.lat; v.longitude = c.lon; }
  }
  if (!v.department && typeof v.postal_code === 'string') v.department = v.postal_code.slice(0, 2);
  const q = id && uuid.test(id) ? svc.from('tournoi_clubs').update({ ...v, updated_at: new Date().toISOString() }).eq('id', id) : svc.from('tournoi_clubs').insert(v);
  const { error } = await q;
  if (error) return go(back, undefined, error.code === '23505' ? 'Ce club existe déjà dans cette ville.' : 'Enregistrement impossible.');
  done(); go(back, v.latitude === null ? 'Club enregistré sans coordonnées : il n’apparaîtra pas sur la carte (ajoute latitude et longitude).' : 'Club enregistré.');
}
export async function deleteClub(fd: FormData) {
  const svc = await guard(); const id = String(fd.get('id') ?? ''); if (!uuid.test(id)) return go(`${to}/clubs`, undefined, 'Club introuvable.');
  const { count } = await svc.from('tournoi_events').select('id', { count: 'exact', head: true }).eq('club_id', id);
  if (count) return go(`${to}/clubs`, undefined, `Ce club a ${count} tournoi(s) : détache-les ou supprime-les d’abord.`);
  const { error } = await svc.from('tournoi_clubs').delete().eq('id', id);
  if (error) return go(`${to}/clubs`, undefined, 'Suppression impossible.'); done(); go(`${to}/clubs`, 'Club supprimé.');
}
