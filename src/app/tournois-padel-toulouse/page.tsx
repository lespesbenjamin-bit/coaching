import type { Metadata } from 'next';
import ExplorerPage from '@/components/tournois/ExplorerPage';
import { CategoriesGuide, COMMON_FAQ, Faq } from '@/components/tournois/Editorial';
import { applyFilters, defaultFilters } from '@/lib/tournaments/filters';
import { TOULOUSE } from '@/lib/tournaments/geo';
import { loadExplorerData } from '@/lib/tournaments/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Tournois de padel à Toulouse : calendrier P25 à P3000 — Coach Padel Toulouse',
  description: 'Les prochains tournois de padel à Toulouse et autour (Colomiers, Blagnac, Labège…) : calendrier, liste et carte, filtres par catégorie FFT, type d’épreuve, date et distance.',
  alternates: { canonical: '/tournois-padel-toulouse' },
  openGraph: { title: 'Tournois de padel à Toulouse', description: 'Calendrier des prochains tournois de padel à Toulouse et dans un rayon de 50 km.', url: '/tournois-padel-toulouse', type: 'website', siteName: 'Coach Padel Toulouse', locale: 'fr_FR', images: [{ url: '/og-tournois.jpg', width: 1200, height: 630 }] },
};
export default async function Page() {
  const data = await loadExplorerData(); const preset = { place: TOULOUSE, radius: 50, france: false };
  const near = applyFilters(data.tournaments, data.clubs, defaultFilters(preset), data.today).items;
  const clubIds = new Set(near.map(t => t.club_id)); const clubs = data.clubs.filter(c => clubIds.has(c.id)).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return (
    <ExplorerPage data={data} unavailable={'unavailable' in data && !!data.unavailable} eyebrow="Toulouse et alentours" title={<>Tournois de padel <em>à Toulouse.</em></>}
      sub="Les prochains tournois dans un rayon de 50 km autour de Toulouse : Colomiers, Blagnac, Labège, Muret… Élargis le rayon ou change de ville en un clic." preset={preset} initialView="list" upcomingTitle="Prochains tournois de padel à Toulouse">
      <section className="tn-sec tn-two" aria-labelledby="tn-tls-t">
        <div>
          <h2 id="tn-tls-t">Jouer en compétition <em>autour de Toulouse</em></h2>
          <p>Cette page rassemble les tournois de padel organisés à Toulouse et dans son agglomération, du P25 pour découvrir la compétition aux catégories supérieures. Les distances sont calculées à vol d’oiseau depuis le centre de Toulouse ; change le point de départ ou le rayon dans les filtres pour chercher depuis Colomiers, Blagnac ou n’importe quelle ville.</p>
          <p>Benjamin Lespes coache à l’Ace Padel Club de Colomiers : travailler les situations de match avant un tournoi, c’est ce que fait chaque séance.</p>
        </div>
        <div>
          <h2>Clubs <em>organisateurs</em></h2>
          {clubs.length ? <ul className="tn-links">{clubs.map(c => <li key={c.id}><span style={{ display: 'inline-block', border: '1px solid var(--line)', padding: '8px 14px', fontWeight: 700, color: 'var(--txt)' }}>{c.name}{c.city ? ` · ${c.city}` : ''}</span></li>)}</ul> : <p>Les clubs organisateurs apparaîtront ici dès la publication des premiers tournois.</p>}
        </div>
      </section>
      <CategoriesGuide today={data.today} />
      <Faq items={[{ q: 'Où trouver les tournois de padel à Toulouse ?', a: 'Ici : le calendrier ci-dessus affiche les tournois publiés autour de Toulouse, avec leur club, leur catégorie FFT et le lien d’inscription officiel lorsqu’il est connu.' }, ...COMMON_FAQ]} />
    </ExplorerPage>
  );
}
