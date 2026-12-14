'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { categoryOf, visibleCategories } from '@/lib/tournaments/categories';
import { byDay, monthGrid, weekOf } from '@/lib/tournaments/calendar';
import { addDays, addMonths, fmt, monthKey, monthLabel, startOfWeek } from '@/lib/tournaments/dates';
import { tournamentPath } from '@/lib/tournaments/share';
import type { Club, Result } from '@/lib/tournaments/types';
import TournamentCard from './TournamentCard';
import { WEEKDAYS, dateRange, timeLabel } from './format';

export type CalProps = {
  items: Result[]; clubs: Map<string, Club>; today: string; month: string; setMonth: (m: string) => void; mode: 'month' | 'week'; setMode: (m: 'month' | 'week') => void;
  day: string | null; setDay: (d: string | null) => void; fav: (id: string) => boolean; onFav: (id: string) => void; showDistance: boolean; jumpTo: string | null;
};
const MAX_PILLS = 3;

export default function CalendarView(p: CalProps) {
  const days = useMemo(() => byDay(p.items), [p.items]);
  const anchor = p.day ?? (monthKey(p.today) === p.month ? p.today : `${p.month}-01`);
  const weekDays = weekOf(anchor);
  const weekStart = startOfWeek(anchor);
  const go = (n: number) => { if (p.mode === 'month') { p.setMonth(addMonths(p.month, n)); p.setDay(null); } else { const d = addDays(weekStart, 7 * n); p.setDay(d); p.setMonth(monthKey(d)); } };
  const todayView = () => { p.setMonth(monthKey(p.today)); p.setDay(p.today); };
  const selected = p.day ? days.get(p.day) ?? [] : [];
  const title = p.mode === 'month' ? monthLabel(p.month) : `${fmt(weekDays[0], { day: 'numeric', month: 'short' })} – ${fmt(weekDays[6], { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const present = useMemo(() => [...new Set(p.items.map(t => t.category))], [p.items]);
  const legend = visibleCategories(p.today, present).filter(c => present.includes(c.code));
  const thisMonthCount = useMemo(() => p.items.filter(t => t.start_date.startsWith(p.month) || t.end_date.startsWith(p.month)).length, [p.items, p.month]);

  return (
    <div className="tn-cal">
      <div className="tn-calh">
        <div className="tn-nav">
          <button type="button" className="tn-sq" aria-label={p.mode === 'month' ? 'Mois précédent' : 'Semaine précédente'} onClick={() => go(-1)}>‹</button>
          <button type="button" className="tn-sq" aria-label={p.mode === 'month' ? 'Mois suivant' : 'Semaine suivante'} onClick={() => go(1)}>›</button>
          <button type="button" className="tn-btn ghost" style={{ padding: '9px 14px', fontSize: 12 }} onClick={todayView}>Aujourd’hui</button>
        </div>
        <h2 aria-live="polite">{title}</h2>
        <div className="tn-seg" role="group" aria-label="Affichage du calendrier">
          <button type="button" aria-pressed={p.mode === 'month'} onClick={() => p.setMode('month')}>Mois</button>
          <button type="button" aria-pressed={p.mode === 'week'} onClick={() => { p.setMode('week'); if (!p.day) p.setDay(monthKey(p.today) === p.month ? p.today : `${p.month}-01`); }}>Semaine</button>
        </div>
      </div>

      {p.mode === 'month' ? (
        <div className="tn-grid" aria-label={`Calendrier de ${monthLabel(p.month)}`}>
          {WEEKDAYS.map(d => <div key={d} className="tn-wd">{d}</div>)}
          {monthGrid(p.month).flat().map(c => {
            const list = days.get(c.date) ?? []; const dn = Number(c.date.slice(8));
            return (
              <button key={c.date} type="button" className={`tn-day${c.inMonth ? '' : ' out'}${c.date < p.today ? ' past' : ''}${c.date === p.today ? ' today' : ''}`} aria-pressed={p.day === c.date}
                aria-label={`${fmt(c.date, { weekday: 'long', day: 'numeric', month: 'long' })} : ${list.length ? `${list.length} tournoi${list.length > 1 ? 's' : ''}` : 'aucun tournoi'}`} onClick={() => p.setDay(p.day === c.date ? null : c.date)}>
                <span className="tn-dn">{dn}</span>{list.length > 0 && <span className="tn-n">{list.length}</span>}
                <span className="tn-pills">{list.slice(0, MAX_PILLS).map(t => <span key={t.id} className="tn-pill" style={{ ['--c' as string]: categoryOf(t.category)?.color }}>{t.category} {t.event_type === 'jeunes' ? 'J' : t.event_type === 'femmes' ? 'F' : t.event_type === 'mixte' ? 'Mx' : 'H'}</span>)}{list.length > MAX_PILLS && <span className="tn-more">+{list.length - MAX_PILLS}</span>}</span>
                {list.length > 0 && <span className="tn-dots">{list.slice(0, 6).map(t => <i key={t.id} style={{ ['--c' as string]: categoryOf(t.category)?.color }} />)}</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="tn-week">
          {weekDays.map(d => { const list = days.get(d) ?? []; return (
            <section key={d} className={`tn-wcol${d === p.today ? ' today' : ''}`} aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}>
              <h3>{fmt(d, { weekday: 'short', day: 'numeric' })}</h3>
              {list.length === 0 ? <span className="tn-noreg">—</span> : list.map(t => <Link key={t.id} href={tournamentPath(t, p.clubs.get(t.club_id ?? ''))} className="tn-wi" style={{ ['--c' as string]: categoryOf(t.category)?.color }}><b>{t.category} · {t.event_type === 'jeunes' ? 'Jeunes' : t.event_type === 'femmes' ? 'Femmes' : t.event_type === 'mixte' ? 'Mixtes' : 'Hommes'}</b>{p.clubs.get(t.club_id ?? '')?.city ?? ''}{timeLabel(t.start_time) ? ` · ${timeLabel(t.start_time)}` : ''}</Link>)}
            </section>); })}
        </div>
      )}

      {legend.length > 0 && <div className="tn-legend" aria-label="Légende des catégories">{legend.map(c => <span key={c.code} style={{ ['--c' as string]: c.color }}><i />{c.label}</span>)}</div>}

      {thisMonthCount === 0 && p.mode === 'month' && (
        <p className="tn-note" style={{ marginTop: 14 }}>Aucun tournoi ce mois-ci avec ces filtres.{p.jumpTo && <> <button type="button" onClick={() => { p.setMonth(monthKey(p.jumpTo!)); p.setDay(null); }}>Aller au prochain tournoi ({fmt(p.jumpTo, { day: 'numeric', month: 'long' })}) →</button></>}</p>
      )}
      {p.day && (
        <div className="tn-dayp" aria-live="polite">
          <h3>{fmt(p.day, { weekday: 'long', day: 'numeric', month: 'long' })} · {selected.length} tournoi{selected.length > 1 ? 's' : ''}</h3>
          {selected.length === 0 ? <p className="tn-noreg">Aucun tournoi ce jour-là avec ces filtres.</p> : <div className="tn-list">{selected.map(t => <TournamentCard key={t.id} t={t} club={p.clubs.get(t.club_id ?? '')} fav={p.fav(t.id)} onFav={p.onFav} showDistance={p.showDistance} />)}</div>}
        </div>
      )}
    </div>
  );
}
export { dateRange };
