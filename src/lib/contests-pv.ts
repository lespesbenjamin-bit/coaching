import 'server-only';
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { fmtDateTime } from './contests';

export type PvData = {
  contest: { name: string; code_prefix: string; prize_label: string; starts_at: string; closes_at: string; draw_at: string | null; winners_count: number; substitutes_count: number; frozen_count: number | null; frozen_hash: string | null; closed_at: string | null };
  draw: { id: string; kind: string; eligible_count: number; eligible_hash: string; created_by: string; created_at: string; validated_at: string | null; voided_at: string | null; void_reason: string | null };
  winners: { rank: number; role: string; code: string; name: string; email: string; notified_at: string | null }[];
  audit: { at: string; actor: string; action: string }[];
};
function safe(s: string, font: PDFFont) { let o = ''; for (const ch of s.replace(/\s+/g, ' ')) { try { font.encodeText(ch); o += ch; } catch { /* ignoré */ } } return o; }
function wrap(text: string, font: PDFFont, size: number, max: number) {
  const lines: string[] = []; let cur = '';
  for (const w of text.split(' ')) { const t = cur ? `${cur} ${w}` : w; if (font.widthOfTextAtSize(t, size) > max && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

/** Procès-verbal de tirage au sort (document interne : contient l'identité des gagnants, ne pas publier tel quel). */
export async function buildDrawPv(d: PvData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create(); const reg = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([595, 842]); let y = 800; const M = 50, W = 495;
  const need = (h: number) => { if (y - h < 60) { page = pdf.addPage([595, 842]); y = 800; } };
  const line = (t: string, o: { size?: number; b?: boolean; color?: [number, number, number]; gap?: number } = {}) => {
    const f = o.b ? bold : reg; const size = o.size ?? 10;
    for (const l of wrap(safe(t, f), f, size, W)) { need(size + 4); page.drawText(l, { x: M, y, size, font: f, color: rgb(...(o.color ?? [0.06, 0.07, 0.06])) }); y -= size + 4; }
    y -= o.gap ?? 0;
  };
  const official = d.draw.kind === 'official';
  line(official ? 'PROCÈS-VERBAL DE TIRAGE AU SORT' : 'SIMULATION DE TIRAGE (SANS VALEUR)', { size: 18, b: true, gap: 4 });
  line(d.contest.name, { size: 12, b: true, gap: 10 });
  if (d.draw.voided_at) line(`TIRAGE ANNULÉ le ${fmtDateTime(d.draw.voided_at)} — motif : ${d.draw.void_reason ?? ''}`, { b: true, color: [0.7, 0.1, 0.1], gap: 8 });
  else if (official && !d.draw.validated_at) line('Tirage enregistré mais NON VALIDÉ : résultat provisoire.', { b: true, color: [0.7, 0.4, 0], gap: 8 });
  line('Organisateur : Benjamin Lespes — Coach Padel Toulouse, SIRET 827 798 794 00018, 9 rue Léon Jaussely, 31100 Toulouse.', { gap: 8 });
  line('1. Jeu', { b: true, size: 11 });
  line(`Lot : ${d.contest.prize_label}. Période de participation : du ${fmtDateTime(d.contest.starts_at)} au ${fmtDateTime(d.contest.closes_at)} (heure de Paris). Tirage prévu : ${d.contest.draw_at ? fmtDateTime(d.contest.draw_at) : 'non précisé'}. ${d.contest.winners_count} gagnant(s), ${d.contest.substitutes_count} remplaçant(s).`, { gap: 6 });
  line('2. Liste des tickets', { b: true, size: 11 });
  line(`Clôture des participations : ${d.contest.closed_at ? fmtDateTime(d.contest.closed_at) : '—'}. Tickets valides figés : ${d.contest.frozen_count ?? '—'}. Empreinte SHA-256 de la liste (numéros valides, triés) : ${d.contest.frozen_hash ?? '—'}.`);
  line(`Tickets éligibles au moment du tirage : ${d.draw.eligible_count}. Empreinte au tirage : ${d.draw.eligible_hash}${d.contest.frozen_hash && d.contest.frozen_hash === d.draw.eligible_hash ? ' (identique à la clôture)' : ''}.`, { gap: 6 });
  line('3. Méthode', { b: true, size: 11 });
  line('Tirage informatique effectué par le serveur au moyen d’un générateur de nombres aléatoires cryptographique. Chaque ticket valide a la même probabilité d’être tiré. Une même personne (même adresse e-mail) ne peut être tirée qu’une fois ; ses autres tickets sont écartés après son tirage. Le résultat est enregistré de façon inaltérable avant tout affichage ; l’animation de présentation ne décide de rien.', { gap: 6 });
  line('4. Résultat', { b: true, size: 11 });
  line(`Tirage ${official ? 'officiel' : 'de simulation'} n° ${d.draw.id}, effectué le ${fmtDateTime(d.draw.created_at)} par ${d.draw.created_by}.${d.draw.validated_at ? ` Validé le ${fmtDateTime(d.draw.validated_at)}.` : ''}`);
  for (const w of d.winners) line(`${w.role === 'winner' ? 'GAGNANT' : `REMPLAÇANT ${w.rank - d.contest.winners_count}`} — ticket ${w.code} — ${w.name} — ${w.email}${w.notified_at ? ` — prévenu le ${fmtDateTime(w.notified_at)}` : ' — non prévenu'}`, { b: w.role === 'winner' });
  y -= 6; line('5. Journal des événements du jeu (extrait)', { b: true, size: 11 });
  for (const a of d.audit.slice(0, 25)) line(`${fmtDateTime(a.at)} — ${a.actor} — ${a.action}`, { size: 9 });
  y -= 14; need(60); line('Fait à Toulouse, le ____________________', { gap: 20 }); line('Signature de l’Organisateur :');
  return pdf.save();
}
