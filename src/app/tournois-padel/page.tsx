import type { Metadata } from 'next';
import ExplorerPage from '@/components/tournois/ExplorerPage';
import { CategoriesGuide, COMMON_FAQ, Faq } from '@/components/tournois/Editorial';
import { loadExplorerData } from '@/lib/tournaments/server';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ demo?: string }> }): Promise<Metadata> {
  const demo = (await searchParams).demo === '1';
  return {
    title: 'Tournois de padel : trouve ton prochain tournoi FFT — Coach Padel Toulouse',
    description: 'Calendrier, liste et carte des tournois de padel (P25 à P3000) autour de toi : filtre par ville, rayon, catégorie, type d’épreuve et date. Retrouve les prochains tournois à Toulouse, en Occitanie et en France.',
    alternates: { canonical: '/tournois-padel' }, robots: demo ? { index: false, follow: false } : undefined,
    openGraph: { title: 'Trouve ton prochain tournoi de padel', description: 'Calendrier, liste et carte des tournois de padel autour de toi, filtrés selon ton niveau.', url: '/tournois-padel', type: 'website', siteName: 'Coach Padel Toulouse', locale: 'fr_FR', images: [{ url: '/og-tournois.jpg', width: 1200, height: 630 }] },
  };
}
export default async function Page({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const demo = (await searchParams).demo === '1'; const data = await loadExplorerData({ demo });
  return (
    <ExplorerPage data={data} unavailable={'unavailable' in data && !!data.unavailable} eyebrow="Tournois de padel" title={<>Trouve ton <em>prochain tournoi.</em></>}
      sub="Retrouve les prochains tournois de padel autour de toi, filtre selon ton niveau et organise ta saison." preset={{ france: false }} upcomingTitle="Prochains tournois de padel">
      <CategoriesGuide today={data.today} />
      <Faq items={COMMON_FAQ} />
    </ExplorerPage>
  );
}
