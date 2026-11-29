import { ticketsForVoucher } from './contests-server';
import { contestEmailHtml } from './contests';
import 'server-only';
import { randomInt } from 'node:crypto';
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { FONT_REG, FONT_BOLD, PHOTO_JPG } from './assets/voucher-assets';
import { Resend } from 'resend';
import { serviceClient } from './supabase/admin';
import { euros } from './dates';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';        // sans 0/O/1/I : pas d'ambiguïté à la lecture
export const newCode = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const formatCode = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`;
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

export type Voucher = {
  id: string; code: string; label: string; credits: number; amount_cents: number; status: string; buyer_name: string; buyer_email: string;
  recipient_name: string | null; message: string | null; expires_at: string | null; email_sent_at: string | null;
};

/** pdf-lib n'encode que le jeu WinAnsi : on retire ce qu'il ne sait pas écrire (emoji…) plutôt que d'échouer. */
function safe(s: string, font: PDFFont) {
  let out = '';
  for (const ch of s.replace(/\s+/g, ' ')) { try { font.encodeText(ch); out += ch; } catch { /* caractère ignoré */ } }
  return out;
}
function wrap(text: string, font: PDFFont, size: number, max: number) {
  const lines: string[] = []; let cur = '';
  for (const w of text.split(' ')) { const t = cur ? `${cur} ${w}` : w; if (font.widthOfTextAtSize(t, size) > max && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

/** Bon cadeau : carte paysage 842 × 420 pt (noir, vert citron, photo), polices DejaVu embarquées (accents corrects). */
export async function buildVoucherPdf(v: Voucher, origin: string): Promise<Uint8Array> {
  void origin;
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit); const page = pdf.addPage([842, 420]);
  const reg = await pdf.embedFont(Buffer.from(FONT_REG, 'base64'), { subset: true }); const bold = await pdf.embedFont(Buffer.from(FONT_BOLD, 'base64'), { subset: true });
  const photo = await pdf.embedJpg(Buffer.from(PHOTO_JPG, 'base64'));
  const ink = rgb(0.0627, 0.0784, 0.0627), volt = rgb(0.8314, 1, 0.1961), grey = rgb(0.7255, 0.7569, 0.7098), white = rgb(1, 1, 1);
  const text = (t: string, x: number, y: number, size: number, f: PDFFont, color = white) => page.drawText(safe(t, f), { x, y, size, font: f, color });
  const fit = (t: string, f: PDFFont, size: number, max: number) => { let sz = size; while (sz > 12 && f.widthOfTextAtSize(safe(t, f), sz) > max) sz -= 1; return sz; };

  page.drawRectangle({ x: 0, y: 0, width: 842, height: 420, color: ink });
  page.drawImage(photo, { x: 542, y: 0, width: 300, height: 420 });
  page.drawRectangle({ x: 538, y: 0, width: 4, height: 420, color: volt });

  text('BENJAMIN LESPES', 32, 382, 15, bold); text('COACH PADEL TOULOUSE', 32, 365, 10, bold, volt);
  text('LE PLAISIR DE JOUER. LE PLAISIR DE PROGRESSER.', 32, 321, 9, reg, grey);
  text('Bon cadeau.', 30, 263, 48, bold);
  text(v.label, 32, 224, fit(v.label, bold, 26, 474), bold, volt);

  const who = v.recipient_name || v.buyer_name;
  text(v.recipient_name ? 'OFFERT À' : 'OFFERT PAR', 33, 184, 9, bold, grey);
  text(who, 32, 155, fit(who, bold, 25, 474), bold);
  const note = v.message ? `« ${v.message} »` : v.recipient_name ? `De la part de ${v.buyer_name}` : '';
  if (note) {
    let size = 13, lines = wrap(safe(note, reg), reg, size, 474);
    if (lines.length > 2) { size = 10; lines = wrap(safe(note, reg), reg, size, 474); }
    const all = lines.length; lines = lines.slice(0, 3); if (all > 3) lines[2] = lines[2].replace(/.{0,2}$/, '…');
    const top = lines.length === 3 ? 134 : 130;
    lines.forEach((l, i) => text(l, 32, top - i * (size + 3), size, reg));
  }
  page.drawRectangle({ x: 32, y: 103, width: 474, height: 1, color: rgb(0.2549, 0.2824, 0.2314) });
  text('CODE CADEAU', 32, 82, 9, reg, grey); text(formatCode(v.code), 32, 62, 14, bold);
  text('LIEU', 245, 82, 9, reg, grey); text('Ace Padel Club · Colomiers', 245, 62, 12, reg);
  text('Réservation : coachpadeltoulouse.fr', 32, 34, 11, reg, volt);
  const until = v.expires_at ? new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(v.expires_at)) : null;
  text(`${until ? `Valable jusqu’au ${until} · ` : ''}Valeur ${euros(v.amount_cents)} · non remboursable, non échangeable contre de l’argent`, 32, 16, 8, reg, grey);
  return pdf.save();
}

export function emailConfigured() { return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM); }
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Envoie le bon (PDF) à l'acheteur. Marque email_sent_at ; sans effet si déjà envoyé. */
export type EmailStatus = 'sent' | 'already' | 'not_configured' | 'failed';
export async function sendVoucherEmail(v: Voucher, origin: string, force = false): Promise<EmailStatus> { return (await sendVoucherEmailDetailed(v, origin, force)).status; }
/** Comme sendVoucherEmail, avec la raison de l'échec (message du service d'envoi, sans donnée personnelle) : journalisée côté serveur et affichée à l'administrateur. */
export async function sendVoucherEmailDetailed(v: Voucher, origin: string, force = false): Promise<{ status: EmailStatus; reason?: string }> {
  if (!emailConfigured()) { console.error('voucher email: RESEND_API_KEY ou EMAIL_FROM manquant'); return { status: 'not_configured', reason: 'RESEND_API_KEY ou EMAIL_FROM non défini sur Vercel' }; }
  if (v.email_sent_at && !force) return { status: 'already' };
  try {
    const pdf = await buildVoucherPdf(v, origin); const tk = await ticketsForVoucher(v.id); const contestHtml = tk ? contestEmailHtml(tk.contest, tk.codes, origin) : ''; const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM!, to: v.buyer_email, subject: 'Votre bon cadeau Coach Padel Toulouse',
      html: `<p>Bonjour ${esc(v.buyer_name)},</p><p>Merci pour votre achat ! Vous trouverez en pièce jointe votre bon cadeau : <b>${esc(v.label)}</b>.</p><p>Il suffit de l'imprimer ou de le transférer à la personne que vous souhaitez gâter. Le code est valable jusqu'à la date indiquée sur le bon.</p><p>Benjamin — Coach Padel Toulouse</p>${contestHtml}`,
      attachments: [{ filename: `bon-cadeau-${v.code}.pdf`, content: Buffer.from(pdf) }],
    }, { idempotencyKey: `voucher:${v.id}${force ? ':' + Date.now() : ''}` });
    if (error) throw new Error(error.message);
    await serviceClient().from('gift_vouchers').update({ email_sent_at: new Date().toISOString() }).eq('id', v.id);
    if (process.env.ADMIN_NOTIFY_EMAIL && !force) await resend.emails.send({ from: process.env.EMAIL_FROM!, to: process.env.ADMIN_NOTIFY_EMAIL, subject: `Bon cadeau vendu : ${v.label}`,
      html: `<p>${esc(v.buyer_name)} (${esc(v.buyer_email)}) vient d'acheter <b>${esc(v.label)}</b> (${euros(v.amount_cents)}).</p><p>Suivi : /admin/bons-cadeaux</p>` }).catch(() => undefined);
    return { status: 'sent' };
  } catch (e) { const reason = e instanceof Error ? e.message.slice(0, 200) : 'erreur inconnue'; console.error('voucher email failed:', reason); return { status: 'failed', reason }; }
}
