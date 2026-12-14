import { addDays } from './dates';
import { categoryOf, eventTypeLabel } from './categories';
import type { Club, PublicTournament } from './types';

export const SITE = 'https://www.coachpadeltoulouse.fr';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slugify = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
/** Adresse lisible d'une fiche : /tournois-padel/p250-hommes-toulouse-2026-12-20-<identifiant>. Seul l'identifiant final compte. */
export const tournamentSlug = (t: Pick<PublicTournament, 'id' | 'category' | 'event_type' | 'start_date'>, club?: Pick<Club, 'city' | 'name'> | null) =>
  `${slugify(`${t.category} ${t.event_type} ${club?.city || club?.name || ''} ${t.start_date}`)}-${t.id}`;
export const idFromSlug = (slug: string) => { const m = slug.match(UUID)?.[0] ?? (/(demo-\d{3})$/.exec(slug)?.[1] ?? null); return m ? m.toLowerCase() : null; };
export const tournamentPath = (t: Parameters<typeof tournamentSlug>[0], club?: Parameters<typeof tournamentSlug>[1]) => `/tournois-padel/${tournamentSlug(t, club)}`;

export const fullTitle = (t: PublicTournament) => t.name;
export const subtitle = (t: PublicTournament) => `${t.category} ${eventTypeLabel(t.event_type)}${t.age_category ? ` ${t.age_category}` : ''}`;
export const placeLine = (c?: Club | null) => c ? [c.name, [c.postal_code, c.city].filter(Boolean).join(' ')].filter(Boolean).join(' — ') : '';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line: string) {                                              // lignes de 75 octets au plus (RFC 5545), sans couper un caractère
  const out: string[] = []; let cur = '', bytes = 0;
  for (const ch of line) { const b = Buffer.byteLength(ch); if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; } cur += ch; bytes += b; }
  out.push(cur); return out.join('\r\n ');
}
const ymd = (s: string) => s.replace(/-/g, '');
const description = (t: PublicTournament, url: string) => [`${subtitle(t)}${t.start_time ? ` · début à ${t.start_time}` : ''}`, t.registration_url ? `Inscription : ${t.registration_url}` : '', `Fiche : ${url}`].filter(Boolean).join('\n');

/** Fichier .ics (agenda Apple, Outlook…). Événement sur la ou les journées entières : l'heure de début, si connue, figure dans la description. */
export function buildIcs(t: PublicTournament, club: Club | null, url: string, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Coach Padel Toulouse//Tournois//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${t.id}@coachpadeltoulouse.fr`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(t.start_date)}`, `DTEND;VALUE=DATE:${ymd(addDays(t.end_date, 1))}`,
    `SUMMARY:${esc(`${t.name} (${subtitle(t)})`)}`, `DESCRIPTION:${esc(description(t, url))}`, club ? `LOCATION:${esc([club.name, club.address, club.postal_code, club.city].filter(Boolean).join(', '))}` : '', `URL:${url}`,
    t.is_cancelled ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean);
  return lines.map(fold).join('\r\n') + '\r\n';
}
export function googleCalendarUrl(t: PublicTournament, club: Club | null, url: string) {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: `${t.name} (${subtitle(t)})`, dates: `${ymd(t.start_date)}/${ymd(addDays(t.end_date, 1))}`, details: description(t, url) });
  if (club) p.set('location', [club.name, club.address, club.postal_code, club.city].filter(Boolean).join(', '));
  return `https://calendar.google.com/calendar/render?${p}`;
}
export const whatsappUrl = (t: PublicTournament, url: string) => `https://wa.me/?text=${encodeURIComponent(`${t.name} — ${subtitle(t)} le ${t.start_date.split('-').reverse().join('/')}\n${url}`)}`;
export const colorOf = (code: string) => categoryOf(code)?.color ?? '#9aa0a6';

/** Décalage horaire de Paris à une date donnée (« +01:00 » / « +02:00 »), pour les dates-heures des données structurées. */
export function parisOffset(date: string) {
  const part = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', timeZoneName: 'longOffset' }).formatToParts(new Date(`${date}T12:00:00Z`)).find(p => p.type === 'timeZoneName')?.value ?? 'GMT+01:00';
  return part.replace('GMT', '') || '+00:00';
}
/** Données structurées schema.org/Event, uniquement quand le nom, la date et le lieu (club) sont connus. Rien n'est inventé : prix, disponibilité et lien n'apparaissent que s'ils existent. */
export function eventJsonLd(t: PublicTournament, club: Club | null, url: string) {
  if (!club || t.is_demo || !t.name || !t.start_date) return null;
  const start = t.start_time ? `${t.start_date}T${t.start_time}:00${parisOffset(t.start_date)}` : t.start_date;
  const availability = t.registration_status === 'open' ? 'https://schema.org/InStock' : t.registration_status === 'full' ? 'https://schema.org/SoldOut' : t.registration_status === 'upcoming' ? 'https://schema.org/PreOrder' : undefined;
  return {
    '@context': 'https://schema.org', '@type': 'SportsEvent', name: t.name, startDate: start, endDate: t.end_date, url,
    eventStatus: t.is_cancelled ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', sport: 'Padel',
    description: t.description ?? `${subtitle(t)} — tournoi de padel homologué FFT.`,
    location: { '@type': 'Place', name: club.name, address: { '@type': 'PostalAddress', streetAddress: club.address ?? undefined, postalCode: club.postal_code ?? undefined, addressLocality: club.city ?? undefined, addressCountry: 'FR' },
      ...(club.latitude !== null && club.longitude !== null ? { geo: { '@type': 'GeoCoordinates', latitude: club.latitude, longitude: club.longitude } } : {}) },
    organizer: { '@type': 'Organization', name: club.name, ...(club.website ? { url: club.website } : {}) },
    ...(t.registration_url && t.entry_fee !== null ? { offers: { '@type': 'Offer', url: t.registration_url, price: t.entry_fee, priceCurrency: 'EUR', ...(availability ? { availability } : {}), ...(t.registration_deadline ? { validThrough: t.registration_deadline } : {}) } } : {}),
  };
}
export const jsonLdScript = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c');
