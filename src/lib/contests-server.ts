import 'server-only';
import { serviceClient } from '@/lib/supabase/admin';
import type { Contest } from './contests';

const COLS = 'id,code_prefix,name,prize_label,prize_value_cents,winners_count,substitutes_count,status,starts_at,closes_at,draw_at,rules_url,email_title,email_text,cancel_on_partial_refund,next_number,closed_at,frozen_count,frozen_hash,description';

/** Concours en cours d'inscription (ou programmé), le plus récent. Ne casse jamais le site : null si la table n'existe pas encore. */
export async function activeContest(): Promise<(Contest & { rules: { product_code: string; tickets: number }[] }) | null> {
  try {
    const now = new Date().toISOString();
    const { data, error } = await serviceClient().from('contests').select(COLS).in('status', ['active', 'scheduled']).lte('starts_at', now).gt('closes_at', now).order('starts_at', { ascending: false }).limit(1).maybeSingle();
    if (error || !data) return null;
    const { data: rules } = await serviceClient().from('contest_rules').select('product_code,tickets').eq('contest_id', data.id);
    return { ...(data as Contest), rules: rules ?? [] };
  } catch { return null; }
}

/** Numéros attribués à un bon (jamais recalculés : on relit ce qui existe). */
export async function ticketsForVoucher(voucherId: string): Promise<{ contest: Contest; codes: string[] } | null> {
  try {
    const { data: t } = await serviceClient().from('contest_tickets').select('code,contest_id,number').eq('voucher_id', voucherId).eq('status', 'valid').order('number');
    if (!t?.length) return null;
    const { data: c } = await serviceClient().from('contests').select(COLS).eq('id', t[0].contest_id).single();
    return c ? { contest: c as Contest, codes: t.map(x => x.code) } : null;
  } catch { return null; }
}

/** Attribue les tickets (idempotent) ; n'échoue jamais pour l'appelant : le paiement prime. */
export async function issueTickets(voucherId: string): Promise<void> {
  try {
    const { error } = await serviceClient().rpc('issue_contest_tickets', { p_voucher: voucherId });
    if (error && !/issue_contest_tickets|does not exist/i.test(error.message)) console.error('issue tickets error', error.code, error.message.slice(0, 120));
  } catch (e) { console.error('issue tickets failed', e instanceof Error ? e.message.slice(0, 120) : e); }
}

/** Le bandeau « jeu concours » reste affiché tant qu'un concours est programmé ou en cours (même avant l'ouverture) et jusqu'à sa clôture.
 *  Si les tables n'existent pas encore (migration non appliquée), on garde l'affichage d'origine plutôt que de masquer le bandeau. */
export async function contestBannerVisible(): Promise<boolean> {
  try {
    const { data, error } = await serviceClient().from('contests').select('id').in('status', ['active', 'scheduled']).gt('closes_at', new Date().toISOString()).limit(1);
    if (error) return true;
    return (data?.length ?? 0) > 0;
  } catch { return true; }
}
