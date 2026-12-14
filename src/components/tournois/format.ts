import { fmt, isoWeekday } from '@/lib/tournaments/dates';
import type { PublicTournament } from '@/lib/tournaments/types';

export const dateRange = (t: Pick<PublicTournament, 'start_date' | 'end_date'>) =>
  t.start_date === t.end_date ? fmt(t.start_date, { weekday: 'short', day: 'numeric', month: 'short' }) : `${fmt(t.start_date, { weekday: 'short', day: 'numeric' })} – ${fmt(t.end_date, { weekday: 'short', day: 'numeric', month: 'short' })}`;
export const longRange = (t: Pick<PublicTournament, 'start_date' | 'end_date'>) =>
  t.start_date === t.end_date ? fmt(t.start_date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : `du ${fmt(t.start_date, { weekday: 'long', day: 'numeric', month: 'long' })} au ${fmt(t.end_date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`;
export const priceLabel = (fee: number | null) => fee === null ? null : fee === 0 ? 'Gratuit' : `${fee.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} € / joueur`;
export const distLabel = (d: number | null) => d === null ? null : d < 1 ? '< 1 km' : `${Math.round(d)} km`;
export const timeLabel = (t: string | null) => t ? `${t.slice(0, 2)}h${t.slice(3, 5) === '00' ? '' : t.slice(3, 5)}` : null;
export const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
export { isoWeekday };
