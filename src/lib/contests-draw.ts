import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { drawTickets, publicName, type TicketRow } from './contests';

export type DrawResult = { drawId: string; kind: 'simulation' | 'official'; eligible: number; winners: { rank: number; role: 'winner' | 'substitute'; code: string; label: string }[] };
const MSG: Record<string, string> = { P0127: 'Clôturez d’abord les participations (tirage officiel).', P0131: 'Un tirage officiel existe déjà.', P0130: 'Tirage invalide.', P0050: 'Concours introuvable.' };

/** Tirage côté serveur : générateur cryptographique, une personne = un seul tirage, enregistrement transactionnel AVANT tout affichage. */
export async function performDraw(svc: SupabaseClient, contestId: string, kind: 'simulation' | 'official', actor: string): Promise<{ ok: true; result: DrawResult } | { ok: false; error: string }> {
  const { data: c } = await svc.from('contests').select('winners_count,substitutes_count').eq('id', contestId).single();
  if (!c) return { ok: false, error: 'Concours introuvable.' };
  const { data: t } = await svc.from('contest_tickets').select('id,code,buyer_name,buyer_email_norm').eq('contest_id', contestId).eq('status', 'valid').order('number');
  const eligible = (t ?? []) as (Pick<TicketRow, 'id' | 'code' | 'buyer_name' | 'buyer_email_norm'>)[];
  if (!eligible.length) return { ok: false, error: 'Aucun ticket valide.' };
  const picked = drawTickets(eligible, c.winners_count + c.substitutes_count);
  const { data: drawId, error } = await svc.rpc('contest_record_draw', { p_contest: contestId, p_kind: kind, p_actor: actor, p_ticket_ids: picked.map(x => x.id) });
  if (error || !drawId) return { ok: false, error: MSG[error?.code ?? ''] ?? 'Tirage impossible.' };
  return { ok: true, result: { drawId, kind, eligible: eligible.length, winners: picked.map((p, i) => ({ rank: i + 1, role: i < c.winners_count ? 'winner' as const : 'substitute' as const, code: p.code, label: publicName(p.buyer_name) })) } };
}
