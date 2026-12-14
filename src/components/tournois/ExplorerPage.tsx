import Link from 'next/link';
import type { ReactNode } from 'react';
import { getAdminUser } from '@/lib/auth';
import { applyFilters, defaultFilters } from '@/lib/tournaments/filters';
import { dateRangeText } from './text';
import { eventJsonLd, jsonLdScript, SITE, tournamentPath } from '@/lib/tournaments/share';
import type { ExplorerData, Filters } from '@/lib/tournaments/types';
import Explorer from './Explorer';
import './tournois.css';

/** Page de recherche de tournois (accueil de l'espace et pages locales) : en-tête, recherche interactive, liste statique pour les moteurs de recherche, contenu éditorial. */
export default async function ExplorerPage({ data, unavailable, eyebrow, title, sub, preset, initialView, upcomingTitle, children }: {
  data: ExplorerData; unavailable?: boolean; eyebrow: string; title: ReactNode; sub: string; preset?: Partial<Filters>; initialView?: 'calendar' | 'list' | 'map' | 'favorites'; upcomingTitle: string; children?: ReactNode;
}) {
  const clubs = new Map(data.clubs.map(c => [c.id, c]));
  const upcoming = applyFilters(data.tournaments, data.clubs, defaultFilters(preset), data.today).items.slice(0, 12);
  const ld = data.demo ? [] : upcoming.slice(0, 10).map(t => eventJsonLd(t, clubs.get(t.club_id ?? '') ?? null, `${SITE}${tournamentPath(t, clubs.get(t.club_id ?? ''))}`)).filter(Boolean);
  const isAdmin = !data.demo && data.tournaments.length === 0 ? !!(await getAdminUser()) : false;
  return (
    <main className="tn">
      <header className="tn-hero">
        <p className="tn-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="sub">{sub}</p>
        {data.demo && <div className="tn-demo" role="note"><b>Données de démonstration</b> — les clubs et tournois ci-dessous sont fictifs et n’existent pas. Ils servent uniquement à visualiser l’interface. <Link href="/tournois-padel" style={{ color: 'var(--warn)', fontWeight: 800 }}>Quitter la démonstration</Link></div>}
        {unavailable && <div className="tn-demo" role="alert"><b>Service momentanément indisponible</b> — les tournois ne peuvent pas être chargés pour le moment. Réessaie dans quelques minutes.</div>}
        {isAdmin && <div className="tn-demo" role="note"><b>Aperçu administrateur</b> — aucun tournoi n’est publié. <Link href="/tournois-padel?demo=1" style={{ color: 'var(--warn)', fontWeight: 800 }}>Voir avec des données de démonstration</Link> · <Link href="/admin/tournois" style={{ color: 'var(--warn)', fontWeight: 800 }}>Gérer les tournois</Link></div>}
      </header>
      <Explorer data={data} preset={preset} initialView={initialView} />
      {upcoming.length > 0 && (
        <section className="tn-sec" aria-labelledby="tn-up-t">
          <h2 id="tn-up-t">{upcomingTitle}</h2>
          <ul className="tn-up">{upcoming.map(t => { const c = clubs.get(t.club_id ?? ''); return <li key={t.id}><Link href={tournamentPath(t, c)}>{t.category} · {t.name.replace(/^\[DÉMO\]\s*/, '')}</Link><small>{dateRangeText(t)}{c?.city ? ` · ${c.city}` : ''}</small></li>; })}</ul>
        </section>
      )}
      {children}
      {ld.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />}
    </main>
  );
}
