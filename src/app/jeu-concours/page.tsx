import type { Metadata } from 'next';
import { serviceClient } from '@/lib/supabase/admin';
import { fmtDateTime } from '@/lib/contests';
import ContestLive from './ContestLive';
import './concours.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const metadata: Metadata = {
  title: 'Grand tirage de Noël 2026 — Coach Padel Toulouse',
  description: 'Saisissez votre numéro pour découvrir votre résultat au grand jeu concours de Noël.',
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
  const { count, error: te } = await svc.from('contest_tickets').select('id', { count: 'exact', head: true })
    .eq('contest_id', c.id).eq('status', 'valid');
  if (te || count == null) throw new Error('Tickets unavailable');
  const { data: d, error: de } = await svc.from('contest_draws')
    .select('validated_at').eq('contest_id', c.id).eq('kind','official').is('voided_at', null)
    .not('validated_at','is',null).maybeSingle();
  if (de) throw new Error('Draw unavailable');
  return { c, count, publishedAt: c.status === 'drawn' ? (d?.validated_at ?? null) : null };
}

export default async function Page() {
  try {
    const { c, count, publishedAt } = await readContest();
    const prize = c.prize_value_cents == null ? null : new Intl.NumberFormat('fr-FR', {style:'currency',currency:'EUR',maximumFractionDigits:0}).format(c.prize_value_cents/100);
    const rulesUrl = c.rules_url?.startsWith('/') && !c.rules_url.startsWith('//') ? c.rules_url : '/reglement-jeu-concours';
    return <main className="xmas-contest">
      <header className="xmas-brand"><a href="/" aria-label="Accueil Coach Padel Toulouse"><span className="xmas-bl">BL</span><span>Benjamin Lespes<small>COACH PADEL TOULOUSE</small></span></a><span>Jeu concours de Noël</span></header>
      <section className="xmas-hero">
        <div className="xmas-copy">
          <p className="xmas-kicker">Coach Padel Toulouse · Noël 2026</p>
          <h1>Une achetée.<br/><em>Dix à gagner.</em></h1>
          <p className="xmas-lead">{c.prize_label} à remporter à l’Ace Padel Club.</p>
          {prize && <div className="xmas-prize"><strong>{prize}</strong><span>de coaching offert<br/>terrain inclus</span></div>}
          <a className="xmas-cta" href="#mon-numero">Découvrir mon résultat</a>
        </div>
        <ContestLive count={count} publishedAt={publishedAt} drawAt={c.draw_at} />
      </section>
      <section className="xmas-info">
        <div><h2>Chaque numéro compte.</h2><p>Une séance achetée = une chance. Chaque ticket éligible a la même probabilité d’être tiré au sort. Les inscriptions sont closes depuis le {fmtDateTime(c.closes_at)}.</p></div>
        <div><h2>Un gagnant, un beau cadeau.</h2><p>Le gagnant sera contacté directement à l’adresse communiquée lors de son inscription. Le résultat à l’écran ne suffit pas à prouver son identité.</p><a href={rulesUrl}>Consulter le règlement du concours</a></div>
      </section>
      <footer className="xmas-foot">Benjamin Lespes · Coach Padel Toulouse · Ace Padel Club, Colomiers</footer>
    </main>;
  } catch {
    return <main className="xmas-contest"><section className="xmas-error"><h1>Grand tirage de Noël</h1><p>Les données du concours sont momentanément indisponibles. Merci de réessayer ultérieurement : aucun résultat n’est affiché en cas d’erreur.</p><a href="/jeu-concours">Actualiser la page</a> · <a href="/reglement-jeu-concours">Règlement</a></section></main>;
  }
}
