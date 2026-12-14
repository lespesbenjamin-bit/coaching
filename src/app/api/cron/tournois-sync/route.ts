import { timingSafeEqual } from 'node:crypto';
import { serviceClient } from '@/lib/supabase/admin';
import { parisToday } from '@/lib/campaigns';
import { automaticSources } from '@/lib/tournaments/sources';
import { planImport } from '@/lib/tournaments/import-plan';
import { applyPlan, loadForPlan } from '@/lib/tournaments/admin-server';

/**
 * Synchronisation quotidienne, à brancher (planificateur externe ou Vercel Cron) UNIQUEMENT quand une source automatique autorisée est activée.
 * Protégée par CRON_SECRET (en-tête Authorization: Bearer …). Sans CRON_SECRET configuré, la route refuse tout.
 * Déclenchée chaque jour à 04:17 UTC par vercel.json ; Vercel envoie CRON_SECRET automatiquement. Sans source activée (FFT_TENUP_ENABLED=1), elle ne fait que journaliser « ignoré ».
 * Nouveaux tournois en brouillon, sauf TOURNOIS_AUTO_PUBLISH=1 (publication automatique).
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET; const got = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!secret || !same(got, secret)) return new Response('Non autorisé', { status: 401 });
  const svc = serviceClient(); const sources = automaticSources(); const out: Record<string, unknown> = {};
  if (!sources.length) { await svc.from('tournoi_sync_logs').insert({ source: 'auto', status: 'skipped', trigger: 'cron', finished_at: new Date().toISOString(), error_details: 'Aucune source automatique autorisée activée.' }); return Response.json({ skipped: true }); }
  for (const s of sources) {
    try { const r = await s.fetchAll!(); if (r.diagnostic) await svc.from('tournoi_sync_logs').insert({ source: `${s.id}-champs`, status: 'skipped', trigger: 'cron', finished_at: new Date().toISOString(), error_details: r.diagnostic }); const { existing, clubs } = await loadForPlan(svc); out[s.id] = await applyPlan(svc, planImport({ source: s.id, rows: r.rows, existing, clubs, today: parisToday() }), { source: s.id, trigger: 'cron', publishNew: process.env.TOURNOIS_AUTO_PUBLISH === '1' }); }
    catch (e) { await svc.from('tournoi_sync_logs').insert({ source: s.id, status: 'error', trigger: 'cron', finished_at: new Date().toISOString(), error_details: (e as Error).message.slice(0, 1000) }); out[s.id] = 'error'; }
  }
  return Response.json(out);
}
