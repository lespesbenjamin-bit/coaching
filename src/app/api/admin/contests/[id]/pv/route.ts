import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/admin';
import { buildDrawPv } from '@/lib/contests-pv';

export const dynamic = 'force-dynamic'; export const runtime = 'nodejs';
/** PV d'un tirage (?draw=<id>, sinon le tirage officiel non annulé le plus récent). Administrateur uniquement. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  const { id } = await params; const drawId = new URL(req.url).searchParams.get('draw');
  if (!/^[0-9a-f-]{36}$/i.test(id) || (drawId && !/^[0-9a-f-]{36}$/i.test(drawId))) return NextResponse.json({ error: 'Requête invalide' }, { status: 400 });
  const svc = serviceClient();
  const { data: c } = await svc.from('contests').select('name,code_prefix,prize_label,starts_at,closes_at,draw_at,winners_count,substitutes_count,frozen_count,frozen_hash,closed_at').eq('id', id).single();
  let q = svc.from('contest_draws').select('id,kind,eligible_count,eligible_hash,created_by,created_at,validated_at,voided_at,void_reason').eq('contest_id', id);
  q = drawId ? q.eq('id', drawId) : q.eq('kind', 'official').is('voided_at', null);
  const { data: draws } = await q.order('created_at', { ascending: false }).limit(1); const draw = draws?.[0];
  if (!c || !draw) return NextResponse.json({ error: 'Aucun tirage' }, { status: 404 });
  const [{ data: ws }, { data: audit }] = await Promise.all([
    svc.from('contest_winners').select('rank,role,notified_at,contest_tickets(code,buyer_name,buyer_email_norm)').eq('draw_id', draw.id).order('rank'),
    svc.from('contest_audit').select('at,actor,action').eq('contest_id', id).order('at'),
  ]);
  const pdf = await buildDrawPv({ contest: c, draw, audit: audit ?? [], winners: (ws ?? []).map((w: any) => ({ rank: w.rank, role: w.role, code: w.contest_tickets.code, name: w.contest_tickets.buyer_name, email: w.contest_tickets.buyer_email_norm, notified_at: w.notified_at })) });
  await svc.rpc('contest_log', { p_contest: id, p_actor: 'administration', p_action: 'pv_downloaded', p_detail: { draw: draw.id } });
  return new NextResponse(Buffer.from(pdf), { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="pv-tirage-${c.code_prefix.toLowerCase()}-${draw.kind}.pdf"`, 'cache-control': 'no-store' } });
}
