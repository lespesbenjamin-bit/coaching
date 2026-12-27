import type { Metadata } from 'next';
import { serviceClient } from '@/lib/supabase/admin';
import { fmtDateTime } from '@/lib/contests';
import ContestLive from './ContestLive';
import './concours.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const metadata: Metadata = {
  title: 'Grand tirage de Noël 2026 — Coach Padel Toulouse',
  description: 'Consultez les numéros éligibles et le résultat officiel du jeu concours de Noël.',
  robots: { index: false, follow: false },
  alternates: { canonical: '/jeu-concours' },
};
const PREFIX = 'NOEL26';

async function readContest() {
  const svc = serviceClient();
  const { data: c, error } = await svc.from('contests')
    .select('id,name,status,prize_label,prize_value_cents,draw_at,closes_at,rules_url,winners_count,frozen_count')
    .eq('code_prefix', PREFIX).maybeSingle();
  if (error || !c || ['draft', 'archived'].includes(c.status)) throw new Error('Contest unavailable');
  const codes: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data: t, error: te } = await svc.from('contest_tickets').select('code')
      .eq('contest_id', c.id).eq('status', 'valid').order('number').range(from, from + 999);
    if (te || !t || from > 100000) throw new Error('Tickets unavailable');
    codes.push(...t.map(row => String(row.code)));
    if (t.length < 1000) break;
  }
  const { data: d, error: de } = await svc.from('contest_draws')
    .select('id,validated_at,eligible_count')
    .eq('contest_id', c.id).eq('kind', 'official').is('voided_at', null)
    .not('validated_at', 'is', null).maybeSingle();
  if (de) throw new Error('Draw unavailable');
  let winnerCodes: string[] = [];
  if (d) {
    const { data: w, error: we } = await svc.from('contest_winners')
      .select('ticket_id,rank').eq('draw_id', d.id).eq('role', 'winner').order('rank');
    if (we || !w?.length) throw new Error('Winner unavailable');
    const { data: ts, error: tse } = await svc.from('contest_tickets')
      .select('id,code').eq('contest_id', c.id).in('id', w.map(row => row.ticket_id));
    if (tse || !ts || ts.length !== w.length) throw new Error('Winner unavailable');
    const byId = new Map(ts.map(t => [t.id, t.code]));
    winnerCodes = w.map(row => byId.get(row.ticket_id)!).filter(Boolean);
  }
  return { c, codes, winnerCodes, publishedAt: d?.validated_at ?? null };
}

export default async function Page() {
  try {
    const { c, codes, winnerCodes, publishedAt } = await readContest();
    const prize = c.prize_value_cents == null ? null : new Intl.NumberFormat('fr-FR', {style:'currency',currency:'EUR',maximumFractionDigits:0}).format(c.prize_value_cents/100);
    const rulesUrl = c.rules_url?.startsWith('/') && !c.rules_url.startsWith('//') ? c.rules_url : '/reglement-jeu-concours';
    return <main className="xmas-contest">
      <section className="xmas-hero">
        <div className="xmas-copy">
          <p className="xmas-kicker">Coach Padel Toulouse · Noël 2026</p>
          <h1>Une achetée.<br/><em>Dix à gagner.</em></h1>
          <p className="xmas-lead">{c.prize_label} à remporter à l’Ace Padel Club.</p>
          {prize && <div className="xmas-prize"><strong>{prize}</strong><span>de coaching offert<br/>terrain inclus</span></div>}
          <a className="xmas-cta" href="#mon-numero">Vérifier mes numéros</a>
        </div>
        <ContestLive codes={codes} winnerCodes={winnerCodes} publishedAt={publishedAt} drawAt={c.draw_at} closesAt={c.closes_at} />
      </section>
      <section className="xmas-info">
        <div><h2>Chaque numéro compte.</h2><p>Une séance achetée = une chance. Chaque ticket éligible a la même probabilité d’être tiré au sort. Les inscriptions sont closes depuis le {fmtDateTime(c.closes_at)}.</p></div>
        <div><h2>Un gagnant, un beau cadeau.</h2><p>Le gagnant sera contacté directement à l’adresse communiquée lors de son inscription. Le numéro affiché ne suffit pas à prouver son identité.</p><a href={rulesUrl}>Consulter le règlement du concours</a></div>
      </section>
      <footer className="xmas-foot">Benjamin Lespes · Coach Padel Toulouse · Ace Padel Club, Colomiers</footer>
    </main>;
  } catch {
    return <main className="xmas-contest"><section className="xmas-error"><h1>Grand tirage de Noël</h1><p>Les données du concours sont momentanément indisponibles. Merci de réessayer ultérieurement : aucun résultat n’est affiché en cas d’erreur.</p><a href="/jeu-concours">Actualiser la page</a> · <a href="/reglement-jeu-concours">Règlement</a></section></main>;
  }
}
