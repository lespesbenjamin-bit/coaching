import { getAdminUser } from '@/lib/auth';
import { CSV_TEMPLATE } from '@/lib/tournaments/csv';

export const dynamic = 'force-dynamic';
export async function GET() {
  if (!(await getAdminUser())) return new Response('Non autorisé', { status: 401 });
  const example = 'exemple-1;Open de Noël;P250;hommes;;Club Exemple;Toulouse;31000;2026-12-20;;09:00;2026-12-15;https://exemple.fr/inscription;open;25;32;Tournoi fictif à remplacer\n';
  return new Response('﻿' + CSV_TEMPLATE + example, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="modele-tournois.csv"', 'cache-control': 'no-store' } });
}
