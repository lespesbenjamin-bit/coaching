import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { getAdminUser } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/admin';
import { loadContest, loadTickets, aggregate } from '@/lib/contests-data';
import { toCsv, fmtDateTime, publicName } from '@/lib/contests';

export const dynamic = 'force-dynamic'; export const runtime = 'nodejs';
const eur = (c: number) => (c / 100).toFixed(2).replace('.', ',');

/** Exports du jeu concours : participants, tickets (données personnelles — administrateur uniquement) et liste publique anonymisée. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  const { id } = await params; if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Requête invalide' }, { status: 400 });
  const u = new URL(req.url); const kind = u.searchParams.get('kind') ?? 'tickets'; const format = u.searchParams.get('format') === 'xlsx' ? 'xlsx' : 'csv';
  if (!['participants', 'tickets', 'public'].includes(kind)) return NextResponse.json({ error: 'Type inconnu' }, { status: 400 });
  const c = await loadContest(id); if (!c) return NextResponse.json({ error: 'Concours introuvable' }, { status: 404 });
  const tickets = await loadTickets(id); let headers: string[]; let rows: unknown[][];
  if (kind === 'participants') {
    headers = ['Nom', 'E-mail', 'Téléphone', 'Achats', 'Tickets valides', 'Tickets annulés', 'Montant (€)', 'Premier ticket', 'Dernier ticket', 'Numéros valides'];
    rows = aggregate(tickets).map(p => [p.name, p.email, p.phone ?? '', p.purchases, p.valid, p.cancelled, eur(p.amount_cents), fmtDateTime(p.first), fmtDateTime(p.last), p.codes.join(' ')]);
  } else if (kind === 'tickets') {
    headers = ['Numéro', 'Nom', 'E-mail', 'Origine', 'Carte cadeau', 'Montant (€)', 'Paiement', 'Date', 'Statut', 'Motif d’annulation'];
    rows = tickets.map(t => [t.code, t.buyer_name, t.buyer_email_norm, t.source === 'purchase' ? 'Achat' : 'Participation gratuite', t.gift_vouchers?.label ?? '', t.gift_vouchers ? eur(t.gift_vouchers.amount_cents) : '', t.gift_vouchers?.status ?? '', fmtDateTime(t.created_at), t.status === 'valid' ? 'Valide' : 'Annulé', t.cancel_reason ?? '']);
  } else {
    headers = ['Numéro', 'Participant'];                       // aucune donnée de contact : numéros valides et prénom + initiale
    rows = tickets.filter(t => t.status === 'valid').map(t => [t.code, publicName(t.buyer_name)]);
  }
  await serviceClient().rpc('contest_log', { p_contest: id, p_actor: 'administration', p_action: 'export', p_detail: { kind, format, rows: rows.length } });
  const name = `${c.code_prefix.toLowerCase()}-${kind}-${new Date().toISOString().slice(0, 10)}.${format}`;
  const base = { 'cache-control': 'no-store', 'content-disposition': `attachment; filename="${name}"` };
  if (format === 'csv') return new NextResponse(toCsv(headers, rows), { headers: { ...base, 'content-type': 'text/csv; charset=utf-8' } });
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(kind);
  ws.addRow(headers).font = { bold: true }; for (const r of rows) ws.addRow(r.map(v => typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v));
  ws.columns.forEach(col => { col.width = 22; }); ws.views = [{ state: 'frozen', ySplit: 1 }];
  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), { headers: { ...base, 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } });
}
