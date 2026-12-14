import { addDays, isoWeekday } from './dates';
import type { Club, EventType, PublicTournament, RegistrationStatus } from './types';

/**
 * JEU DE DÉMONSTRATION — tournois et clubs FICTIFS, uniquement pour visualiser l'interface (/tournois-padel?demo=1).
 * Jamais enregistré en base, jamais indexé, inscriptions désactivées, bandeau d'avertissement affiché. Les villes et coordonnées sont réelles, les clubs et tournois ne le sont pas.
 */
export const DEMO_CLUBS: Club[] = ([
  ['Toulouse centre', 'Toulouse', '31000', '31', 43.6045, 1.4442], ['Toulouse nord', 'Toulouse', '31200', '31', 43.6420, 1.4440], ['Colomiers', 'Colomiers', '31770', '31', 43.6112, 1.3367],
  ['Blagnac', 'Blagnac', '31700', '31', 43.6376, 1.3902], ['Labège', 'Labège', '31670', '31', 43.5297, 1.4986], ['Albi', 'Albi', '81000', '81', 43.9283, 2.1480],
  ['Montauban', 'Montauban', '82000', '82', 44.0178, 1.3548], ['Castres', 'Castres', '81100', '81', 43.6044, 2.2396], ['Carcassonne', 'Carcassonne', '11000', '11', 43.2130, 2.3491],
  ['Montpellier', 'Montpellier', '34000', '34', 43.6108, 3.8767], ['Perpignan', 'Perpignan', '66000', '66', 42.6887, 2.8948], ['Tarbes', 'Tarbes', '65000', '65', 43.2951, 0.3706],
  ['Bordeaux', 'Bordeaux', '33000', '33', 44.8378, -0.5792], ['Nîmes', 'Nîmes', '30000', '30', 43.8367, 4.3601],
] as const).map(([n, city, cp, dep, lat, lon], i) => ({ id: `demo-club-${i + 1}`, name: `Club Démo ${n}`, address: null, city, postal_code: cp, department: dep, latitude: lat, longitude: lon, website: null }));

const CATS = ['P25', 'P50', 'P100', 'P100', 'P250', 'P250', 'P500', 'P1000', 'P2000', 'P3000'];
const TYPES: EventType[] = ['hommes', 'femmes', 'mixte', 'hommes', 'femmes', 'jeunes'];
const STATUSES: RegistrationStatus[] = ['open', 'open', 'open', 'full', 'waitlist', 'upcoming', 'unknown'];
const TIMES = [null, '09:00', '09:00', '14:00', '18:30'];
const AGES = ['U12', 'U14', 'U16', 'U18'];

export function demoData(today: string): { clubs: Club[]; tournaments: PublicTournament[] } {
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const tournaments: PublicTournament[] = [];
  for (let i = 0; i < 46; i++) {
    const start = addDays(today, 1 + Math.floor(i * 2.7 + rnd() * 3));                    // étalé sur ~4 mois
    const weekend = isoWeekday(start) >= 6 || rnd() > 0.6; const s = weekend ? start : addDays(start, 6 - isoWeekday(start)); // surtout des week-ends
    let cat = pick(CATS); const type = pick(TYPES); const club = DEMO_CLUBS[i % 3 === 0 ? Math.floor(rnd() * DEMO_CLUBS.length) : Math.floor(rnd() * 5)];
    if (type === 'jeunes' && ['P500', 'P1000', 'P2000', 'P3000'].includes(cat)) cat = 'P50';
    const end = rnd() > 0.7 && !['P25', 'P50'].includes(cat) ? addDays(s, 1) : s;
    tournaments.push({ id: `demo-${String(i + 1).padStart(3, '0')}`, external_id: null, source: 'demo', source_url: null, name: `[DÉMO] ${cat} ${type === 'jeunes' ? 'Jeunes' : type === 'mixte' ? 'Mixtes' : type === 'femmes' ? 'Dames' : 'Messieurs'} — ${club.city}`,
      category: cat, event_type: type, age_category: type === 'jeunes' ? pick(AGES) : null, club_id: club.id, start_date: s, end_date: end, start_time: pick(TIMES),
      registration_deadline: addDays(s, -7), registration_url: null, registration_status: pick(STATUSES), entry_fee: rnd() > 0.2 ? [15, 20, 25, 30, 40][Math.floor(rnd() * 5)] : null,
      number_of_pairs: rnd() > 0.5 ? 8 + Math.floor(rnd() * 25) : null, description: 'Tournoi fictif créé pour la démonstration de l’interface. Il n’existe pas.', last_synced_at: null, updated_at: null, is_cancelled: false, is_demo: true });
  }
  return { clubs: DEMO_CLUBS, tournaments };
}
