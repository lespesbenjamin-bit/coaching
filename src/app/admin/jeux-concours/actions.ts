'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { guard, go } from '@/lib/backoffice';
import { parisLocalToIso, winnerEmailHtml, CONTACT_EMAIL } from '@/lib/contests';
import { performDraw } from '@/lib/contests-draw';
import { Resend } from 'resend';

const base = '/admin/jeux-concours';
const uuid = z.string().uuid();
const back = (id: string, tab: string, ok?: string, err?: string): never => go(`${base}?id=${id}&tab=${tab}`, ok, err);
const MSG: Record<string, string> = { P0127: 'Action impossible dans l’état actuel du concours.', P0128: 'Nom et e-mail valides obligatoires.', P0129: 'Cette adresse a déjà une participation gratuite.', P0130: 'Tirage invalide.', P0131: 'Un tirage officiel existe déjà ou est déjà validé.', P0132: 'Motif détaillé obligatoire (10 caractères minimum).', P0050: 'Élément introuvable.' };
const fail = (e: { code?: string; message?: string }) => MSG[e.code ?? ''] ?? 'Opération impossible.';

export async function saveContest(fd: FormData) {
  const svc = await guard(); const id = uuid.parse(fd.get('id'));
  const p = z.object({
    name: z.string().trim().min(1).max(120), prize_label: z.string().trim().min(1).max(160), prize_value: z.coerce.number().min(0).max(100000).optional(),
    winners_count: z.coerce.number().int().min(1).max(10), substitutes_count: z.coerce.number().int().min(0).max(20),
    email_title: z.string().trim().min(1).max(120), email_text: z.string().trim().min(1).max(400), description: z.string().trim().max(600).optional(), conditions: z.string().trim().max(1000).optional(),
    status: z.enum(['draft', 'scheduled', 'active', 'archived']).optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return back(id, 'parametres', undefined, 'Champs invalides');
  const { data: cur } = await svc.from('contests').select('status').eq('id', id).single();
  if (!cur) return back(id, 'parametres', undefined, 'Concours introuvable');
  const locked = ['closed', 'drawn'].includes(cur.status);        // clôturé : seules les informations, pas les règles du jeu
  const s = parisLocalToIso(String(fd.get('starts_at'))); const c = parisLocalToIso(String(fd.get('closes_at'))); const dr = String(fd.get('draw_at') ?? '') ? parisLocalToIso(String(fd.get('draw_at'))) : null;
  const upd: Record<string, unknown> = { name: p.data.name, prize_label: p.data.prize_label, prize_value_cents: p.data.prize_value != null ? Math.round(p.data.prize_value * 100) : null, email_title: p.data.email_title, email_text: p.data.email_text, description: p.data.description || null, conditions: p.data.conditions || null, cancel_on_partial_refund: fd.get('cancel_partial') === 'on', updated_at: new Date().toISOString() };
  if (!locked) {
    if (!s || !c || c <= s || (dr && dr < c)) return back(id, 'parametres', undefined, 'Dates invalides (clôture après ouverture, tirage après clôture).');
    Object.assign(upd, { starts_at: s, closes_at: c, draw_at: dr, winners_count: p.data.winners_count, substitutes_count: p.data.substitutes_count }); if (p.data.status) upd.status = p.data.status;
  } else if (dr) upd.draw_at = dr;
  const { error } = await svc.from('contests').update(upd).eq('id', id);
  if (error) return back(id, 'parametres', undefined, 'Enregistrement impossible : ' + error.message.slice(0, 120));
  if (!locked) for (const [code, key] of [['single', 'r_single'], ['technique', 'r_technique'], ['pack5', 'r_pack5']] as const) {
    const n = Number(fd.get(key)); if (Number.isInteger(n) && n >= 0 && n <= 100) { if (n === 0) await svc.from('contest_rules').delete().eq('contest_id', id).eq('product_code', code); else await svc.from('contest_rules').upsert({ contest_id: id, product_code: code, tickets: n }); }
  }
  await svc.rpc('contest_log', { p_contest: id, p_actor: 'administration', p_action: 'settings_saved', p_detail: { fields: Object.keys(upd).filter(k => k !== 'updated_at') } });
  revalidatePath(base); return back(id, 'parametres', 'Paramètres enregistrés.');
}
export async function closeContest(fd: FormData) {
  const svc = await guard(); const id = uuid.parse(fd.get('id'));
  const { data, error } = await svc.rpc('contest_close', { p_contest: id, p_actor: 'administration' });
  return back(id, 'tirage', error ? undefined : `Participations closes : ${data?.valid_tickets ?? 0} tickets valides figés.`, error ? fail(error) : undefined);
}
export async function addFreeTicket(fd: FormData) {
  const svc = await guard(); const id = uuid.parse(fd.get('id'));
  const { data, error } = await svc.rpc('contest_add_free_ticket', { p_contest: id, p_name: String(fd.get('name') ?? ''), p_email: String(fd.get('email') ?? ''), p_phone: String(fd.get('phone') ?? ''), p_actor: 'administration' });
  return back(id, 'tickets', error ? undefined : `Participation gratuite ajoutée : ${data?.code}`, error ? fail(error) : undefined);
}
/** Tirage : le serveur décide (CSPRNG). Aucune valeur n'est fournie par le navigateur. kind = simulation | official */
export async function runDraw(fd: FormData) {
  const svc = await guard(); const id = uuid.parse(fd.get('id')); const kind = fd.get('kind') === 'official' ? 'official' : 'simulation';
  if (kind === 'official' && fd.get('confirm') !== 'TIRER') return back(id, 'tirage', undefined, 'Saisissez TIRER pour confirmer le tirage officiel.');
  const r = await performDraw(svc, id, kind, 'administration');
  revalidatePath(base); return back(id, 'tirage', r.ok ? (kind === 'official' ? 'Tirage officiel enregistré. Vérifiez puis validez-le.' : 'Simulation effectuée (aucune valeur officielle).') : undefined, r.ok ? undefined : r.error);
}
export async function validateDraw(fd: FormData) {
  const svc = await guard(); const id = uuid.parse(fd.get('id')); const d = uuid.parse(fd.get('draw'));
  const { error } = await svc.rpc('contest_validate_draw', { p_draw: d, p_actor: 'administration' });
  revalidatePath(base); return back(id, 'tirage', error ? undefined : 'Tirage validé : résultat définitif.', error ? fail(error) : undefined);
}
export async function voidDraw(fd: FormData) {
  const svc = await guard(); const id = uuid.parse(fd.get('id')); const d = uuid.parse(fd.get('draw'));
  const { error } = await svc.rpc('contest_void_draw', { p_draw: d, p_reason: String(fd.get('reason') ?? ''), p_actor: 'administration' });
  revalidatePath(base); return back(id, 'tirage', error ? undefined : 'Tirage annulé avec motif (conservé dans l’historique).', error ? fail(error) : undefined);
}

/** Prévient un gagnant ou un remplaçant par e-mail, uniquement après validation du tirage (règlement, article 7). */
export async function notifyWinner(fd: FormData) {
  const svc = await guard(); const id = uuid.parse(fd.get('id')); const draw = uuid.parse(fd.get('draw')); const rank = z.coerce.number().int().min(1).parse(fd.get('rank'));
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return back(id, 'tirage', undefined, 'E-mail non configuré (RESEND_API_KEY / EMAIL_FROM).');
  const { data: d } = await svc.from('contest_draws').select('id,contest_id,kind,validated_at,voided_at').eq('id', draw).single();
  if (!d || d.contest_id !== id || d.kind !== 'official' || d.voided_at || !d.validated_at) return back(id, 'tirage', undefined, 'Validez d’abord le tirage officiel.');
  const { data: w } = await svc.from('contest_winners').select('id,rank,role,notified_at,contest_tickets(code,buyer_name,buyer_email_norm)').eq('draw_id', draw).eq('rank', rank).single();
  const t = (w as any)?.contest_tickets; if (!w || !t) return back(id, 'tirage', undefined, 'Gagnant introuvable.');
  if (w.notified_at && fd.get('again') !== '1') return back(id, 'tirage', undefined, 'Déjà prévenu : utilisez « Renvoyer » pour relancer.');
  const { data: c } = await svc.from('contests').select('name,prize_label,rules_url').eq('id', id).single();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.coachpadeltoulouse.fr';
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM, to: t.buyer_email_norm, replyTo: CONTACT_EMAIL, subject: `Vous avez gagné : ${c?.prize_label ?? 'le jeu concours'} !`,
    html: winnerEmailHtml({ name: t.buyer_name, code: t.code, prize: c?.prize_label ?? '', contest: c?.name ?? '', rulesUrl: (c?.rules_url ?? '').startsWith('/') ? origin + c?.rules_url : c?.rules_url ?? '', role: w.role as 'winner' | 'substitute' }),
  });
  if (error) { await svc.rpc('contest_log', { p_contest: id, p_actor: 'administration', p_action: 'winner_notification_failed', p_detail: { rank, reason: error.message.slice(0, 120) } }); return back(id, 'tirage', undefined, `Envoi impossible : ${error.message.slice(0, 120)}`); }
  await svc.from('contest_winners').update({ notified_at: new Date().toISOString() }).eq('id', w.id);
  await svc.rpc('contest_log', { p_contest: id, p_actor: 'administration', p_action: 'winner_notified', p_detail: { rank, role: w.role, code: t.code } });
  revalidatePath(base); return back(id, 'tirage', `${w.role === 'winner' ? 'Gagnant' : 'Remplaçant'} prévenu : ${t.buyer_email_norm}`);
}

/** Régularise un achat existant sélectionné par le coach, avant la clôture. Aucun envoi de mail. */
export async function repairPurchaseTickets(fd: FormData) {
  const svc = await guard(); const id = uuid.parse(fd.get('id')); const voucher = uuid.parse(fd.get('voucher'));
  const [{data:c,error:ce},{data:v,error:ve}] = await Promise.all([
    svc.from('contests').select('id,status,starts_at,closes_at').eq('id',id).single(),
    svc.from('gift_vouchers').select('id,status,paid_at,product_code').eq('id',voucher).single(),
  ]);
  if (ce||ve||!c||!v||!['active','scheduled'].includes(c.status)||!['paid','redeemed'].includes(v.status)||!v.paid_at||Date.parse(v.paid_at)<Date.parse(c.starts_at)||Date.parse(v.paid_at)>=Date.parse(c.closes_at)) return back(id,'tickets',undefined,'Achat non éligible ou concours clôturé.');
  const {data:rule,error:re}=await svc.from('contest_rules').select('tickets').eq('contest_id',id).eq('product_code',v.product_code).maybeSingle();
  if(re||!rule||rule.tickets<1) return back(id,'tickets',undefined,'Formule non éligible.');
  const {data:matching,error:me}=await svc.from('contests').select('id,contest_rules!inner(product_code)').in('status',['scheduled','active']).lte('starts_at',v.paid_at).gt('closes_at',v.paid_at).eq('contest_rules.product_code',v.product_code).order('starts_at',{ascending:false}).limit(1);
  if(me||matching?.[0]?.id!==id) return back(id,'tickets',undefined,'Concours ambigu : aucune modification.');
  const {data,error}=await svc.rpc('issue_contest_tickets',{p_voucher:voucher});
  if(error) return back(id,'tickets',undefined,fail(error));
  if(!data?.issued && !data?.already) return back(id,'tickets',undefined,'Aucun ticket attribué.');
  const {count,error:te}=await svc.from('contest_tickets').select('id',{count:'exact',head:true}).eq('voucher_id',voucher).eq('contest_id',id).eq('status','valid');
  if(te||count!==rule.tickets) return back(id,'tickets',undefined,'Nombre à vérifier avant de clôturer.');
  revalidatePath(base); return back(id,'tickets',`${count} ticket(s) valides liés au bon. Aucun e-mail envoyé.`);
}
