import { idFromSlug, buildIcs, SITE, tournamentSlug } from '@/lib/tournaments/share';
import { loadTournament } from '@/lib/tournaments/server';

export const dynamic = 'force-dynamic';
/** Fichier .ics d'un tournoi publié (Apple Calendrier, Outlook…). */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const id = idFromSlug((await params).slug); const r = id ? await loadTournament(id) : null;
  if (!r) return new Response('Tournoi introuvable', { status: 404 });
  const slug = tournamentSlug(r.tournament, r.club);
  return new Response(buildIcs(r.tournament, r.club, `${SITE}/tournois-padel/${slug}`), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': `attachment; filename="tournoi-${r.tournament.start_date}.ics"`, 'cache-control': 'public, s-maxage=300' } });
}
