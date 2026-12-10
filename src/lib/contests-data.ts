import 'server-only';
import { serviceClient } from '@/lib/supabase/admin';
import type { Contest, TicketRow } from './contests';

export const CONTEST_COLS = 'id,code_prefix,name,prize_label,prize_value_cents,winners_count,substitutes_count,status,starts_at,closes_at,draw_at,rules_url,email_title,email_text,cancel_on_partial_refund,next_number,closed_at,frozen_count,frozen_hash,description,conditions';
export type TicketFull = TicketRow & { gift_vouchers: { label: string; amount_cents: number; status: string; paid_at: string | null; code: string } | null };
export type Participant = { email: string; name: string; phone: string | null; purchases: number; valid: number; cancelled: number; amount_cents: number; first: string; last: string; codes: string[]; sources: string[] };

export async function loadTickets(contestId: string): Promise<TicketFull[]> {
  const out: TicketFull[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await serviceClient().from('contest_tickets').select('id,number,code,source,voucher_id,buyer_email_norm,buyer_name,buyer_phone,status,cancel_reason,created_at,gift_vouchers(label,amount_cents,status,paid_at,code)').eq('contest_id', contestId).order('number').range(from, from + 999);
    if (!data?.length) break; out.push(...(data as unknown as TicketFull[])); if (data.length < 1000) break;
  }
  return out;
}
/** Participants = personnes distinctes (adresse e-mail normalisée), achats cumulés. Le montant compte chaque carte une seule fois. */
export function aggregate(tickets: TicketFull[]): Participant[] {
  const m = new Map<string, Participant & { v: Set<string> }>();
  for (const t of tickets) {
    let p = m.get(t.buyer_email_norm);
    if (!p) { p = { email: t.buyer_email_norm, name: t.buyer_name, phone: t.buyer_phone, purchases: 0, valid: 0, cancelled: 0, amount_cents: 0, first: t.created_at, last: t.created_at, codes: [], sources: [], v: new Set() }; m.set(t.buyer_email_norm, p); }
    p.name = t.buyer_name; p.phone = p.phone ?? t.buyer_phone; p.last = t.created_at; if (t.created_at < p.first) p.first = t.created_at;
    if (t.status === 'valid') { p.valid++; p.codes.push(t.code); } else p.cancelled++;
    if (t.voucher_id && !p.v.has(t.voucher_id)) { p.v.add(t.voucher_id); p.purchases++; if (t.status === 'valid') p.amount_cents += t.gift_vouchers?.amount_cents ?? 0; }
    if (!p.sources.includes(t.source)) p.sources.push(t.source);
  }
  return [...m.values()].map(({ v, ...p }) => p).sort((a, b) => b.valid - a.valid || a.name.localeCompare(b.name));
}
export async function loadContest(id: string): Promise<Contest | null> {
  const { data } = await serviceClient().from('contests').select(CONTEST_COLS).eq('id', id).maybeSingle(); return (data as Contest | null) ?? null;
}
