'use client';
import Link from 'next/link';
import { categoryOf, eventTypeLabel, statusLabel } from '@/lib/tournaments/categories';
import { tournamentPath } from '@/lib/tournaments/share';
import type { Club, Result } from '@/lib/tournaments/types';
import { track } from '@/lib/track';
import { dateRange, distLabel, priceLabel, timeLabel } from './format';

export function Star({ on }: { on: boolean }) { return <svg viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>; }

export default function TournamentCard({ t, club, fav, onFav, showDistance }: { t: Result; club?: Club | null; fav: boolean; onFav: (id: string) => void; showDistance: boolean }) {
  const cat = categoryOf(t.category); const price = priceLabel(t.entry_fee); const dist = showDistance ? distLabel(t.distance) : null; const time = timeLabel(t.start_time);
  const href = tournamentPath(t, club);
  return (
    <article className="tn-card" style={{ ['--c' as string]: cat?.color ?? '#9aa0a6' }}>
      <button type="button" className="tn-fav" aria-pressed={fav} aria-label={fav ? `Retirer ${t.name} des favoris` : `Ajouter ${t.name} aux favoris`} onClick={() => onFav(t.id)}><Star on={fav} /></button>
      <div className="tn-ct">
        <span className="tn-cat">{t.category}</span><span className="tn-tag">{eventTypeLabel(t.event_type)}{t.age_category ? ` ${t.age_category}` : ''}</span>
        <span className={`tn-st ${t.registration_status}`}>{statusLabel(t.registration_status)}</span>{t.is_demo && <span className="tn-demo-tag">Démo · fictif</span>}
      </div>
      <h3><Link href={href}>{t.name}</Link></h3>
      <div className="tn-meta">
        <span><b>{dateRange(t)}</b>{time ? ` · ${time}` : ''}</span>
        {club && <span>{club.name}{club.city && !club.name.includes(club.city) ? ` · ${club.city}` : ''}</span>}
        {dist && <span>{dist}</span>}{price && <span>{price}</span>}
      </div>
      <div className="tn-act">
        <Link className="tn-btn" href={href}>Voir le tournoi</Link>
        {t.registration_url && !t.is_demo
          ? <a className={t.registration_status === 'full' ? 'tn-btn ghost' : 'tn-btn ghost'} href={t.registration_url} target="_blank" rel="noopener noreferrer nofollow" onClick={() => track('tournoi_inscription_clic', { cat: t.category })}>{t.registration_status === 'full' ? 'Voir l’inscription' : 'S’inscrire'} ↗</a>
          : <span className="tn-noreg">{t.is_demo ? 'Inscription indisponible (démo)' : 'Lien d’inscription non communiqué'}</span>}
      </div>
    </article>
  );
}
