import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ImportPlan } from './import-plan';
import { clubKey } from './import-plan';
import { geocodeAddress, haversineKm } from './geo';

export type ApplyResult = { created: number; updated: number; cancelled: number; skipped: number; errors: string[] };
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/**
 * Écrit un plan d'import validé : clubs manquants, créations, mises à jour (champs modifiés uniquement, jamais ceux corrigés à la main), annulations.
 * Tout est consigné dans tournoi_sync_logs. Le plan est TOUJOURS recalculé côté serveur avant d'arriver ici.
 */
export async function applyPlan(svc: SupabaseClient, plan: ImportPlan, ctx: { source: string; trigger: 'admin' | 'cron'; publishNew: boolean; fileName?: string }): Promise<ApplyResult> {
  const res: ApplyResult = { created: 0, updated: 0, cancelled: 0, skipped: plan.counts.skip + plan.counts.unchanged, errors: [] };
  const { data: log } = await svc.from('tournoi_sync_logs').insert({ source: ctx.source, status: 'running', trigger: ctx.trigger, file_name: ctx.fileName ?? null }).select('id').single();
  const now = new Date().toISOString();
  try {
    const clubIds = new Map<string, string>();                                        // clubKey -> id
    let geocoded = 0;
    for (const c of plan.newClubs) {
      // Position approximative (centre de la commune) pour que le club apparaisse sur la carte ; à affiner dans « Clubs ». 40 recherches max par import.
      const pos = c.latitude != null && c.longitude != null ? { lat: c.latitude, lon: c.longitude } : c.city && geocoded < 40 ? (geocoded++, await geocodeAddress(`${c.postal_code ?? ''} ${c.city}`.trim())) : null;
      const { data, error } = await svc.from('tournoi_clubs').insert({ name: c.name, city: c.city, address: c.address ?? null, postal_code: c.postal_code, department: c.postal_code ? c.postal_code.slice(0, 2) : null, latitude: pos?.lat ?? null, longitude: pos?.lon ?? null }).select('id').single();
      if (error) { res.errors.push(`Club « ${c.name} » : ${error.message}`); continue; }
      clubIds.set(clubKey(c.name, c.city), data.id);
    }
    // Position précise du club (lieu du tournoi indiqué par la FFT) : remplace une position absente ou approximative (centre de commune, à moins de 15 km).
    const venues = new Map<string, { lat: number; lon: number; address: string | null }>();
    for (const i of plan.items) { const r = i.row; const cid = (i.values?.club_id as string | null | undefined) ?? (i.newClub ? clubIds.get(clubKey(i.newClub.name, i.newClub.city)) : null); if (cid && r?.club_lat != null && r.club_lon != null && !venues.has(cid)) venues.set(cid, { lat: r.club_lat, lon: r.club_lon, address: r.club_address ?? null }); }
    if (venues.size) {
      const { data: cur } = await svc.from('tournoi_clubs').select('id,latitude,longitude,address').in('id', [...venues.keys()]);
      for (const c of (cur ?? []) as { id: string; latitude: number | null; longitude: number | null; address: string | null }[]) {
        const v = venues.get(c.id)!; const approx = c.latitude === null || c.longitude === null || haversineKm({ lat: c.latitude, lon: c.longitude }, { lat: v.lat, lon: v.lon }) < 15;
        if (approx) await svc.from('tournoi_clubs').update({ latitude: v.lat, longitude: v.lon, address: c.address ?? v.address, updated_at: now }).eq('id', c.id);
      }
    }
    const creates = plan.items.filter(i => i.kind === 'create').map(i => {
      const v = { ...i.values! }; if (!v.club_id && i.newClub) v.club_id = clubIds.get(clubKey(i.newClub.name, i.newClub.city)) ?? null;
      return { ...v, source: ctx.source, external_id: i.row?.external_id ?? null, is_published: ctx.publishNew, last_synced_at: now };
    });
    for (const part of chunk(creates, 200)) {
      const { error, count } = await svc.from('tournoi_events').insert(part, { count: 'exact' });
      if (!error) { res.created += count ?? part.length; continue; }
      // Un seul tournoi invalide ferait refuser tout le lot : on réessaie un par un et on ne signale que ceux qui posent problème.
      for (const row of part) {
        const { error: e1 } = await svc.from('tournoi_events').insert(row);
        if (e1) res.errors.push(`Création « ${String((row as { name?: string }).name ?? '?')} » (${String((row as { start_date?: string }).start_date ?? '?')}) : ${e1.message}`); else res.created++;
      }
    }
    for (const i of plan.items.filter(x => x.kind === 'update')) {
      const patch: Record<string, unknown> = { last_synced_at: now, updated_at: now };
      for (const f of i.changed) patch[f] = f === 'club_id' && !i.values![f] && i.newClub ? clubIds.get(clubKey(i.newClub.name, i.newClub.city)) ?? null : i.values![f];
      const { error } = await svc.from('tournoi_events').update(patch).eq('id', i.existingId!); if (error) res.errors.push(`Mise à jour « ${i.name} » : ${error.message}`); else res.updated++;
    }
    for (const part of chunk(plan.items.filter(x => x.kind === 'cancel').map(x => x.existingId!), 200)) { const { error } = await svc.from('tournoi_events').update({ is_cancelled: true, updated_at: now }).in('id', part); if (error) res.errors.push(`Annulation : ${error.message}`); else res.cancelled += part.length; }
    const unchanged = plan.items.filter(x => x.kind === 'unchanged').map(x => x.existingId!);
    for (const part of chunk(unchanged, 200)) await svc.from('tournoi_events').update({ last_synced_at: now }).in('id', part);
  } catch (e) { res.errors.push((e as Error).message); }
  if (log) await svc.from('tournoi_sync_logs').update({ status: res.errors.length ? (res.created + res.updated ? 'partial' : 'error') : 'success', finished_at: new Date().toISOString(),
    imported_count: res.created, updated_count: res.updated, cancelled_count: res.cancelled, skipped_count: res.skipped, error_details: res.errors.length ? res.errors.join('\n').slice(0, 4000) : null }).eq('id', log.id);
  return res;
}

/** Charge l'existant nécessaire au calcul d'un plan d'import (toujours recalculé côté serveur). */
export async function loadForPlan(svc: SupabaseClient) {
  const [{ data: t, error: e1 }, { data: c, error: e2 }] = await Promise.all([svc.from('tournoi_events').select('*').limit(10000), svc.from('tournoi_clubs').select('*').limit(5000)]);
  if (e1 || e2) throw new Error('Les tables des tournois sont indisponibles : la migration 022 n’est pas appliquée dans Supabase.');
  return { existing: (t ?? []) as import('./types').StoredTournament[], clubs: (c ?? []) as import('./types').Club[] };
}
