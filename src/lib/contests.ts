import { randomInt } from 'node:crypto';

/** Jeux concours : fonctions pures (aucun accès base) — testées dans tests/contests.test.ts. */
export type Contest = {
  id: string; code_prefix: string; name: string; prize_label: string; prize_value_cents: number | null;
  winners_count: number; substitutes_count: number; status: 'draft' | 'scheduled' | 'active' | 'closed' | 'drawn' | 'archived';
  starts_at: string; closes_at: string; draw_at: string | null; rules_url: string;
  email_title: string; email_text: string; cancel_on_partial_refund: boolean; next_number: number;
  conditions?: string | null; closed_at: string | null; frozen_count: number | null; frozen_hash: string | null; description: string | null;
};
export type TicketRow = { id: string; number: number; code: string; source: 'purchase' | 'free' | 'manual'; voucher_id: string | null; buyer_email_norm: string; buyer_name: string; buyer_phone: string | null; status: 'valid' | 'cancelled'; cancel_reason: string | null; created_at: string };

export const TZ = 'Europe/Paris';
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const fmtDate = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
export const fmtDateTime = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const normEmail = (s: string) => s.trim().toLowerCase();

/** Un concours accepte des participations à l'instant t (période + statut). */
export function isOpen(c: Pick<Contest, 'status' | 'starts_at' | 'closes_at'>, now = new Date()) {
  return (c.status === 'active' || c.status === 'scheduled') && now >= new Date(c.starts_at) && now < new Date(c.closes_at);
}
export const chancesLabel = (n: number) => `${n} chance${n > 1 ? 's' : ''} au tirage au sort`;

/** Section « jeu concours » de l'e-mail de confirmation. Les tickets ne figurent PAS dans le PDF offert au bénéficiaire. */
export function contestEmailHtml(c: Pick<Contest, 'email_title' | 'email_text' | 'prize_label' | 'draw_at' | 'rules_url'>, codes: string[], origin: string): string {
  if (!codes.length) return '';
  const url = c.rules_url.startsWith('/') ? origin + c.rules_url : c.rules_url;
  const chips = codes.map(k => `<span style="display:inline-block;margin:0 6px 8px 0;padding:8px 12px;background:#d9ff3f;color:#101210;font:700 15px/1 Inter,Arial,sans-serif;letter-spacing:.04em">${esc(k)}</span>`).join('');
  return `<div style="margin:28px 0 0;padding:24px;background:#101210;color:#f7f6f2;font-family:Inter,Arial,sans-serif">
<p style="margin:0 0 6px;font:700 11px/1 Inter,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#d9ff3f">Grand jeu concours</p>
<h2 style="margin:0 0 12px;font:800 22px/1.2 Inter,Arial,sans-serif;color:#f7f6f2">${esc(c.email_title)}</h2>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#f7f6f2">${esc(c.email_text)}</p>
<p style="margin:0 0 10px;font-size:15px;color:#f7f6f2"><b style="color:#d9ff3f">${chancesLabel(codes.length)}</b> — vos numéros :</p>
<div>${chips}</div>
<p style="margin:12px 0 0;font-size:14px;line-height:1.5;color:#f7f6f2">Lot à gagner : <b>${esc(c.prize_label)}</b>.${c.draw_at ? ` Tirage au sort le <b>${esc(fmtDate(c.draw_at))}</b>.` : ''}</p>
<p style="margin:10px 0 0;font-size:14px"><a href="${esc(url)}" style="color:#d9ff3f">Règlement du jeu concours</a></p>
<p style="margin:14px 0 0;font-size:13px;line-height:1.5;color:#c9c8c2">Conservez précieusement cet e-mail. Si l'un de vos numéros est tiré au sort, vous serez directement contacté.</p></div>`;
}

/** Tirage uniforme et sans biais. `rand(n)` doit renvoyer un entier uniforme dans [0, n) : par défaut crypto.randomInt (CSPRNG).
 *  Chaque ticket valide a la même probabilité ; une personne (e-mail) ne peut sortir qu'une fois : ses autres tickets sont écartés après son tirage. */
export function drawTickets<T extends { id: string; buyer_email_norm: string }>(eligible: T[], count: number, rand: (n: number) => number = randomInt): T[] {
  const pool = [...eligible]; const out: T[] = [];
  while (out.length < count && pool.length) {
    const i = rand(pool.length); const pick = pool[i]; out.push(pick);
    for (let k = pool.length - 1; k >= 0; k--) if (pool[k].buyer_email_norm === pick.buyer_email_norm) pool.splice(k, 1);
  }
  return out;
}

/** CSV tableur français : séparateur « ; », BOM UTF-8, neutralisation des formules (=, +, -, @, tab, retour chariot). */
export function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(headers: string[], rows: unknown[][]): string {
  return '﻿' + [headers, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
/** Masque une identité pour la liste publique : « Marie D. » */
export function publicName(full: string): string {
  const p = full.trim().split(/\s+/).filter(Boolean);
  return p.length < 2 ? (p[0]?.slice(0, 1) ?? '') + '.' : `${p[0]} ${p[p.length - 1][0].toUpperCase()}.`;
}
/** Masque une adresse : « m***@gmail.com » */
export function maskEmail(e: string): string { const [u, d] = e.split('@'); return d ? `${u.slice(0, 1)}***@${d}` : '***'; }

/** « 2026-11-29T17:00 » (heure de Paris, saisie d'un champ datetime-local) → instant ISO. */
export function parisLocalToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  for (const off of ['+01:00', '+02:00']) {
    const d = new Date(`${local}:00${off}`); if (isNaN(+d)) return null;
    if (paris(d.toISOString()) === local) return d.toISOString();
  }
  return null;
}
/** Instant ISO → « 2026-11-29T17:00 » en heure de Paris (valeur d'un champ datetime-local). */
export function paris(iso: string): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export const CONTACT_EMAIL = 'lespes.benjamin@gmail.com';
/** E-mail au gagnant (ou à un remplaçant) — règlement, article 7 : réponse sous 15 jours. */
export function winnerEmailHtml(o: { name: string; code: string; prize: string; contest: string; rulesUrl: string; role: 'winner' | 'substitute' }): string {
  const first = esc(o.name.trim().split(/\s+/)[0] ?? '');
  const lead = o.role === 'winner' ? `Félicitations, votre numéro <b>${esc(o.code)}</b> a été tiré au sort : vous gagnez <b>${esc(o.prize)}</b> !` : `Bonne nouvelle : votre numéro <b>${esc(o.code)}</b> a été désigné pour recevoir <b>${esc(o.prize)}</b> dans le cadre du jeu concours.`;
  return `<div style="font-family:Inter,Arial,sans-serif;color:#101210;line-height:1.55"><p>Bonjour ${first},</p><p>${lead}</p>
<p>Merci de répondre à cet e-mail <b>sous 15 jours</b> pour que nous convenions ensemble de la remise du lot et du calendrier des séances (réservation du court incluse). Sans réponse dans ce délai, le lot revient au remplaçant suivant, comme le prévoit le <a href="${esc(o.rulesUrl)}">règlement</a>.</p>
<p>À très vite sur le terrain,<br>Benjamin Lespes — Coach Padel Toulouse</p></div>`;
}

/** Version texte brut du bloc jeu concours (partie texte de l'e-mail). */
export function contestEmailText(c: Pick<Contest, 'email_title' | 'email_text' | 'prize_label' | 'draw_at' | 'rules_url'>, codes: string[], origin: string): string {
  if (!codes.length) return '';
  const url = c.rules_url.startsWith('/') ? origin + c.rules_url : c.rules_url;
  return [c.email_title.toUpperCase(), c.email_text, `${chancesLabel(codes.length)} — vos numéros : ${codes.join(', ')}`, `Lot : ${c.prize_label}.${c.draw_at ? ` Tirage au sort le ${fmtDate(c.draw_at)}.` : ''}`, `Règlement : ${url}`, 'Conservez précieusement cet e-mail. Si l’un de vos numéros est tiré au sort, vous serez directement contacté.'].join('\n');
}
