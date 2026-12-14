import { timingSafeEqual } from 'node:crypto';
import { serviceClient } from '@/lib/supabase/admin';
import { parisToday } from '@/lib/campaigns';
import { automaticSources } from '@/lib/tournaments/sources';
import { planImport } from '@/lib/tournaments/import-plan';
import { applyPlan, loadForPlan } from '@/lib/tournaments/admin-server';

/**
 * Synchronisation quotidienne, à brancher (planificateur externe ou Vercel Cron) UNIQUEMENT quand une source automatique autorisée est activée.
 * Protégée par CRON_SECRET (en-tête Authorization: Bearer …). Sans CRON_SECRET configuré, la route refuse tout.
 * Aucun cron n'est déclaré dans vercel.json : rien ne s'exécute tant que tu ne le décides pas.
 */
export const dynamic = 'force-dynamic';
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET; const got = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!secret || !same(got, secret)) return new Response('Non autorisé', { status: 401 });
  const svc = serviceClient(); const sources = automaticSources(); const out: Record<string, unknown> = {};
  if (!sources.length) { await svc.from('tournament_sync_logs').insert({ source: 'auto', status: 'skipped', trigger: 'cron', finished_at: new Date().toISOString(), error_details: 'Aucune source automatique autorisée activée.' }); return Response.json({ skipped: true }); }
  for (const s of sources) {
    try { const r = await s.fetchAll!(); const { existing, clubs } = await loadForPlan(svc); out[s.id] = await applyPlan(svc, planImport({ source: s.id, rows: r.rows, existing, clubs, today: parisToday() }), { source: s.id, trigger: 'cron', publishNew: false }); }
    catch (e) { await svc.from('tournament_sync_logs').insert({ source: s.id, status: 'error', trigger: 'cron', finished_at: new Date().toISOString(), error_details: (e as Error).message.slice(0, 1000) }); out[s.id] = 'error'; }
  }
  return Response.json(out);
}
