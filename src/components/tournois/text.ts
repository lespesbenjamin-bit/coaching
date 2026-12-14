import { fmt } from '@/lib/tournaments/dates';
/** Date lisible d'un tournoi (rendu serveur). */
export const dateRangeText = (t: { start_date: string; end_date: string }) =>
  t.start_date === t.end_date ? fmt(t.start_date, { weekday: 'long', day: 'numeric', month: 'long' }) : `${fmt(t.start_date, { day: 'numeric', month: 'long' })} au ${fmt(t.end_date, { day: 'numeric', month: 'long' })}`;
