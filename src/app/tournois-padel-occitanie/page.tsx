import type { Metadata } from 'next';
import Link from 'next/link';
import ExplorerPage from '@/components/tournois/ExplorerPage';
import { CategoriesGuide, COMMON_FAQ, Faq } from '@/components/tournois/Editorial';
import { DEPARTMENT_NAMES, OCCITANIE_DEPARTMENTS } from '@/lib/tournaments/categories';
import { applyFilters, defaultFilters } from '@/lib/tournaments/filters';
import { loadExplorerData } from '@/lib/tournaments/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Tournois de padel en Occitanie : calendrier par département — Coach Padel Toulouse',
  description: 'Tous les prochains tournois de padel en Occitanie, de Toulouse à Montpellier en passant par Perpignan, Albi ou Tarbes : calendrier, carte et filtres par catégorie FFT et département.',
  alternates: { canonical: '/tournois-padel-occitanie' },
  openGraph: { title: 'Tournois de padel en Occitanie', description: 'Les prochains tournois de padel dans les 13 départements d’Occitanie.', url: '/tournois-padel-occitanie', type: 'website', siteName: 'Coach Padel Toulouse', locale: 'fr_FR', images: [{ url: '/og-tournois.jpg', width: 1200, height: 630 }] },
};
export default async function Page() {
  const data = await loadExplorerData(); const preset = { place: null, france: true, departments: OCCITANIE_DEPARTMENTS };
  const all = applyFilters(data.tournaments, data.clubs, defaultFilters({ ...preset, departments: [] }), data.today).items;
  const clubDep = new Map(data.clubs.map(c => [c.id, c.department])); const count: Record<string, number> = {};
  for (const t of all) { const d = clubDep.get(t.club_id ?? ''); if (d && OCCITANIE_DEPARTMENTS.includes(d)) count[d] = (count[d] ?? 0) + 1; }
  return (
    <ExplorerPage data={data} unavailable={'unavailable' in data && !!data.unavailable} eyebrow="Région Occitanie" title={<>Tournois de padel <em>en Occitanie.</em></>}
      sub="Les prochains tournois des 13 départements d’Occitanie, de la Haute-Garonne aux Pyrénées-Orientales. Filtre par département, catégorie ou type d’épreuve." preset={{ place: null, france: true }} initialView="calendar" upcomingTitle="Prochains tournois de padel en Occitanie">
      <section className="tn-sec" aria-labelledby="tn-occ-t">
        <h2 id="tn-occ-t">Choisis ton <em>département</em></h2>
        <p>L’Occitanie compte treize départements. Les compteurs indiquent les tournois à venir actuellement publiés ; pour affiner, utilise le filtre « Département » de la recherche ci-dessus.</p>
        <ul className="tn-links">{OCCITANIE_DEPARTMENTS.map(d => <li key={d}><span style={{ display: 'inline-block', border: '1px solid var(--line)', padding: '8px 14px', fontWeight: 700, color: 'var(--txt)' }}>{d} · {DEPARTMENT_NAMES[d]} — {count[d] ?? 0}</span></li>)}</ul>
        <p style={{ marginTop: 16 }}>Tu habites plus près de Toulouse ? Consulte la page <Link href="/tournois-padel-toulouse" style={{ color: 'var(--y)', fontWeight: 700 }}>tournois de padel à Toulouse</Link> pour une recherche par rayon.</p>
      </section>
      <CategoriesGuide today={data.today} />
      <Faq items={[{ q: 'Les tournois d’Occitanie sont-ils organisés par la ligue ?', a: 'Les tournois homologués peuvent être organisés par la FFT, les ligues, les comités départementaux ou les clubs affiliés. Le club organisateur est indiqué sur chaque fiche.' }, ...COMMON_FAQ]} />
    </ExplorerPage>
  );
}
