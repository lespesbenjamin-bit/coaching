'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { visibleCategories } from '@/lib/tournaments/categories';
import { longDate, monthKey } from '@/lib/tournaments/dates';
import { activeFilterCount, applyFilters, defaultFilters } from '@/lib/tournaments/filters';
import { haversineKm } from '@/lib/tournaments/geo';
import type { ExplorerData, Filters, Result } from '@/lib/tournaments/types';
import { track } from '@/lib/track';
import CalendarView from './CalendarView';
import CoachingCta from './CoachingCta';
import FiltersPanel from './FiltersPanel';
import TournamentCard, { Star } from './TournamentCard';
import { useFavorites } from './useFavorites';

const MapView = dynamic(() => import('./MapView'), { ssr: false, loading: () => <div className="tn-mapbox" aria-busy="true"><p className="tn-noreg" style={{ padding: 20 }}>Chargement de la carte…</p></div> });
type View = 'calendar' | 'list' | 'map' | 'favorites';
const PAGE = 30;

export default function Explorer({ data, preset, initialView = 'calendar' }: { data: ExplorerData; preset?: Partial<Filters>; initialView?: View }) {
  const [f, setF] = useState<Filters>(() => defaultFilters(preset)); const [view, setView] = useState<View>(initialView); const [filtersOpen, setFiltersOpen] = useState(false);
  const [month, setMonth] = useState(monthKey(data.today)); const [mode, setMode] = useState<'month' | 'week'>('month'); const [day, setDay] = useState<string | null>(null); const [limit, setLimit] = useState(PAGE);
  const fav = useFavorites();
  const set = useCallback((p: Partial<Filters>) => { setF(prev => ({ ...prev, ...p })); setLimit(PAGE); }, []);
  const reset = () => { setF(defaultFilters(preset)); setDay(null); setLimit(PAGE); };

  const clubs = useMemo(() => new Map(data.clubs.map(c => [c.id, c])), [data.clubs]);
  const { items, unlocated } = useMemo(() => applyFilters(data.tournaments, data.clubs, f, data.today), [data, f]);
  const categories = useMemo(() => visibleCategories(data.today, data.tournaments.map(t => t.category)), [data]);
  const ages = useMemo(() => [...new Set(data.tournaments.map(t => t.age_category).filter((x): x is string => !!x))], [data.tournaments]);
  const departments = useMemo(() => [...new Set(data.clubs.map(c => c.department).filter((x): x is string => !!x))].sort(), [data.clubs]);
  const clubOptions = useMemo(() => [...data.clubs].sort((a, b) => a.name.localeCompare(b.name, 'fr')), [data.clubs]);
  const favList = useMemo<Result[]>(() => data.tournaments.filter(t => fav.has(t.id)).sort((a, b) => a.start_date.localeCompare(b.start_date)).map(t => { const c = clubs.get(t.club_id ?? ''); return { ...t, distance: f.place && c && c.latitude !== null && c.longitude !== null ? haversineKm(f.place, { lat: c.latitude, lon: c.longitude }) : null }; }), [data.tournaments, fav.ids, clubs, f.place]); // eslint-disable-line react-hooks/exhaustive-deps
  const jumpTo = useMemo(() => items.map(t => t.start_date).filter(d => !d.startsWith(month)).sort().find(d => d > `${month}-31`) ?? items.map(t => t.start_date).sort()[0] ?? null, [items, month]);
  const n = activeFilterCount(f); const showDistance = !!f.place && !f.france;
  const mainCategory = f.categories.length === 1 ? f.categories[0] : null;
  useEffect(() => { track('tournois_vue', { v: view }); }, [view]);

  const grouped = useMemo(() => { const m = new Map<string, Result[]>(); for (const t of items.slice(0, limit)) (m.get(t.start_date) ?? m.set(t.start_date, []).get(t.start_date)!).push(t); return [...m]; }, [items, limit]);
  const card = (t: Result) => <TournamentCard key={t.id} t={t} club={clubs.get(t.club_id ?? '')} fav={fav.has(t.id)} onFav={fav.toggle} showDistance={showDistance} />;

  if (!data.tournaments.length) {
    return <div className="tn-wrap"><div className="tn-state" style={{ gridColumn: '1 / -1' }}><h2>Les premiers tournois arrivent</h2><p>Aucun tournoi n’est publié pour le moment. Reviens très vite : le calendrier se remplit au fil des homologations.</p><p><Link className="tn-btn" href="/#individuel">Préparer ma saison avec un coach</Link></p></div></div>;
  }
  return (
    <div className="tn-wrap">
      <div className="tn-side">
        <button type="button" className="tn-fbtn" aria-expanded={filtersOpen} aria-controls="tn-filters" onClick={() => setFiltersOpen(o => !o)}>{filtersOpen ? 'Masquer les filtres' : 'Filtrer et chercher autour de moi'}<span>{n || (f.place ? '●' : '')}</span></button>
        <FiltersPanel f={f} set={set} reset={reset} categories={categories} clubs={clubOptions} departments={departments} ages={ages} open={filtersOpen} />
      </div>
      <div className="tn-main">
        <div className="tn-bar">
          <div className="tn-tabs" role="tablist" aria-label="Mode d’affichage">
            {([['calendar', 'Calendrier'], ['list', 'Liste'], ['map', 'Carte'], ['favorites', 'Favoris']] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={view === k} className="tn-tab" onClick={() => setView(k)}>{l}{k === 'favorites' && favList.length > 0 && <b>{favList.length}</b>}</button>))}
          </div>
          {view !== 'favorites' && <p className="tn-count" aria-live="polite"><b>{items.length}</b>tournoi{items.length > 1 ? 's' : ''}</p>}
          {view === 'list' && f.place && <label className="tn-sort">Trier par<select value={f.sort} onChange={e => set({ sort: e.target.value as Filters['sort'] })}><option value="date">Date</option><option value="distance">Distance</option></select></label>}
        </div>

        {view !== 'favorites' && unlocated > 0 && <p className="tn-note">{unlocated} tournoi{unlocated > 1 ? 's' : ''} dont le club n’a pas de position connue {unlocated > 1 ? 'ne sont' : 'n’est'} pas affiché{unlocated > 1 ? 's' : ''} dans ce rayon. <button type="button" onClick={() => set({ france: true })}>Chercher partout en France</button></p>}

        {view !== 'favorites' && items.length === 0 && (
          <div className="tn-empty"><h2>Aucun tournoi trouvé</h2><p>Aucun tournoi ne correspond à ces filtres.{!f.france && f.radius < 200 ? ' Essaie d’élargir le rayon' : ''}{n ? ' ou de retirer un filtre' : ''}.</p>
            <p style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}><button type="button" className="tn-btn" onClick={reset}>Réinitialiser les filtres</button>{!f.france && <button type="button" className="tn-btn ghost" onClick={() => set({ france: true })}>Toute la France</button>}</p></div>
        )}

        {view === 'calendar' && <CalendarView items={items} clubs={clubs} today={data.today} month={month} setMonth={setMonth} mode={mode} setMode={setMode} day={day} setDay={setDay} fav={fav.has} onFav={fav.toggle} showDistance={showDistance} jumpTo={jumpTo} />}
        {view === 'list' && items.length > 0 && (
          <div className="tn-list">
            {f.sort === 'distance' && f.place ? items.slice(0, limit).map(card) : grouped.map(([d, list]) => (
              <section key={d}><h2 className="tn-dh">{longDate(d)}<span>{list.length} tournoi{list.length > 1 ? 's' : ''}</span></h2><div className="tn-list">{list.map(card)}</div></section>))}
            {items.length > limit && <button type="button" className="tn-btn ghost" onClick={() => setLimit(l => l + PAGE)}>Afficher plus ({items.length - limit} restants)</button>}
          </div>
        )}
        {view === 'map' && items.length > 0 && <MapView items={items} clubs={clubs} f={{ place: f.place, radius: f.radius, france: f.france }} />}
        {view === 'favorites' && (
          favList.length === 0
            ? <div className="tn-empty"><h2>Pas encore de favori</h2><p>Touche l’étoile <span style={{ display: 'inline-block', width: 16, verticalAlign: -3 }}><Star on={false} /></span> d’un tournoi pour le retrouver ici.</p></div>
            : <><p className="tn-note">{fav.user === 'in' ? 'Tes favoris sont synchronisés avec ton compte joueur.' : <>Tes favoris sont enregistrés sur cet appareil. <Link href="/connexion" style={{ color: 'var(--y)', fontWeight: 800 }}>Connecte-toi</Link> pour les retrouver partout.</>}</p><div className="tn-list">{favList.map(card)}</div></>
        )}
        <CoachingCta category={mainCategory} />
        <p className="tn-src" style={{ marginTop: 16, fontSize: 12.5, color: 'var(--mut)' }}>Les informations proviennent des organisateurs ou de l’import des tournois homologués par la FFT ; vérifie toujours les conditions et l’ouverture des inscriptions auprès de l’organisateur. {data.demo ? 'Mode démonstration : tournois fictifs.' : ''}</p>
      </div>
    </div>
  );
}
