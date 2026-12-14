import { describe, expect, it } from 'vitest';
import { CATEGORIES, categoryValidOn, visibleCategories } from '@/lib/tournaments/categories';
import { haversineKm, placesFromApi, searchPlaces, TOULOUSE } from '@/lib/tournaments/geo';
import { addDays, addMonths, isoWeekday, startOfWeek } from '@/lib/tournaments/dates';
import { applyFilters, defaultFilters, resolveRange } from '@/lib/tournaments/filters';
import { byDay, monthGrid } from '@/lib/tournaments/calendar';
import { buildIcs, googleCalendarUrl, idFromSlug, tournamentSlug, whatsappUrl } from '@/lib/tournaments/share';
import { parseTournamentCsv, toFee, toIsoDate, toTime } from '@/lib/tournaments/csv';
import { planImport } from '@/lib/tournaments/import-plan';
import { demoData } from '@/lib/tournaments/demo';
import type { Club, PublicTournament, StoredTournament } from '@/lib/tournaments/types';

const club = (id: string, city: string, lat: number | null, lon: number | null, dep = '31'): Club => ({ id, name: `Club ${city}`, address: null, city, postal_code: null, department: dep, latitude: lat, longitude: lon, website: null });
const C = [club('c1', 'Colomiers', 43.6112, 1.3367), club('c2', 'Montpellier', 43.6108, 3.8767, '34'), club('c3', 'Sans GPS', null, null)];
const T = (o: Partial<PublicTournament> & { id: string }): PublicTournament => ({ external_id: null, source: 'csv', source_url: null, name: o.id, category: 'P100', event_type: 'hommes', age_category: null, club_id: 'c1',
  start_date: '2026-12-20', end_date: '2026-12-20', start_time: '09:00', registration_deadline: null, registration_url: null, registration_status: 'open', entry_fee: 25, number_of_pairs: null,
  description: null, last_synced_at: null, updated_at: null, is_cancelled: false, ...o });
const TODAY = '2026-12-14';                                              // lundi

describe('catégories FFT', () => {
  it('P1500 disparaît et P3000 apparaît avec l’année sportive 2027', () => {
    expect(categoryValidOn('P1500', '2026-06-01')).toBe(true); expect(categoryValidOn('P1500', '2026-09-01')).toBe(false);
    expect(categoryValidOn('P3000', '2026-06-01')).toBe(false); expect(categoryValidOn('P3000', '2026-12-14')).toBe(true);
    expect(categoryValidOn('P999', '2026-12-14')).toBe(false);
  });
  it('le filtre n’affiche pas une catégorie inexistante, sauf si les données en contiennent', () => {
    expect(visibleCategories(TODAY, []).map(c => c.code)).toEqual(['P25', 'P50', 'P100', 'P250', 'P500', 'P1000', 'P2000', 'P3000']);
    expect(visibleCategories(TODAY, ['P1500']).map(c => c.code)).toContain('P1500');
    expect(CATEGORIES.every(c => /^#[0-9a-f]{6}$/i.test(c.color))).toBe(true);
  });
});

describe('distance', () => {
  it('haversine : Toulouse–Colomiers ≈ 8 km, Toulouse–Paris ≈ 588 km', () => {
    expect(haversineKm(TOULOUSE, { lat: 43.6112, lon: 1.3367 })).toBeGreaterThan(7); expect(haversineKm(TOULOUSE, { lat: 43.6112, lon: 1.3367 })).toBeLessThan(10);
    expect(Math.round(haversineKm(TOULOUSE, { lat: 48.8566, lon: 2.3522 }))).toBeGreaterThan(580); expect(Math.round(haversineKm(TOULOUSE, { lat: 48.8566, lon: 2.3522 }))).toBeLessThan(600);
  });
  it('lit la réponse de l’API des communes et ignore les entrées sans coordonnées', () => {
    expect(placesFromApi([{ nom: 'Albi', centre: { coordinates: [2.148, 43.9283] }, departement: { code: '81' } }, { nom: 'Sans centre' }])).toEqual([{ lat: 43.9283, lon: 2.148, label: 'Albi (81)' }]);
  });
  it('repli local quand l’API est indisponible', async () => {
    const down = (async () => { throw new Error('réseau'); }) as unknown as typeof fetch;
    expect((await searchPlaces('colom', undefined, down)).map(p => p.label)).toContain('Colomiers (31)');
    const ok = (async () => ({ ok: true, json: async () => [{ nom: 'Muret', centre: { coordinates: [1.33, 43.46] } }] })) as unknown as typeof fetch;
    expect((await searchPlaces('mur', undefined, ok))[0].label).toBe('Muret');
  });
});

describe('filtres combinés', () => {
  const all = [
    T({ id: 'a' }), T({ id: 'b', category: 'P250', event_type: 'femmes', start_date: '2026-12-26', end_date: '2026-12-26', start_time: '14:00', registration_status: 'full' }),
    T({ id: 'c', club_id: 'c2', category: 'P500', start_date: '2027-01-10', end_date: '2027-01-10', start_time: null }), T({ id: 'd', club_id: 'c3' }),
    T({ id: 'e', is_cancelled: true }), T({ id: 'f', start_date: '2026-12-01', end_date: '2026-12-01' }), T({ id: 'g', club_id: null, entry_fee: null }),
    T({ id: 'h', event_type: 'jeunes', age_category: 'U14', start_date: '2026-12-19', end_date: '2026-12-21', start_time: '18:30' }),
  ];
  const ids = (f = defaultFilters()) => applyFilters(all, C, f, TODAY).items.map(t => t.id);
  it('rayon 50 km autour de Toulouse : exclut Montpellier, les clubs sans GPS, les tournois sans club, les annulés et le passé', () => {
    expect(ids()).toEqual(['h', 'a', 'b']); const r = applyFilters(all, C, defaultFilters(), TODAY); expect(r.unlocated).toBe(2);
  });
  it('« toute la France » garde les tournois lointains ou non localisés', () => { expect(ids(defaultFilters({ france: true })).sort()).toEqual(['a', 'b', 'c', 'd', 'g', 'h']); });
  it('le rayon est respecté à la borne', () => { expect(ids(defaultFilters({ radius: 5 }))).toEqual([]); expect(ids(defaultFilters({ radius: 10 }))).toEqual(['h', 'a', 'b']); });
  it('catégorie + type + statut', () => {
    expect(ids(defaultFilters({ france: true, categories: ['P250'] }))).toEqual(['b']);
    expect(ids(defaultFilters({ eventTypes: ['jeunes'] }))).toEqual(['h']); expect(ids(defaultFilters({ ageCategories: ['U14'] }))).toEqual(['h']);
    expect(ids(defaultFilters({ statuses: ['full'] }))).toEqual(['b']); expect(ids(defaultFilters({ france: true, statuses: ['open'], categories: ['P100', 'P500'] })).sort()).toEqual(['a', 'c', 'd', 'g', 'h']);
  });
  it('créneaux : un horaire inconnu n’est jamais deviné', () => {
    expect(ids(defaultFilters({ france: true, slots: ['morning'] })).sort()).toEqual(['a', 'd', 'g']); expect(ids(defaultFilters({ france: true, slots: ['evening'] }))).toEqual(['h']);
    expect(ids(defaultFilters({ france: true, slots: ['afternoon'] }))).toEqual(['b']);
  });
  it('jours de la semaine (un tournoi de plusieurs jours compte chaque jour) et prix maximum (prix inconnu écarté)', () => {
    expect(isoWeekday('2026-12-19')).toBe(6); expect(ids(defaultFilters({ weekdays: [7] }))).toEqual(['h', 'a']);     // h : 19→21 décembre (dimanche inclus) ; a : dimanche 20
    expect(ids(defaultFilters({ france: true, maxFee: 20 }))).toEqual([]); expect(ids(defaultFilters({ france: true, maxFee: 25 })).sort()).toEqual(['a', 'b', 'c', 'd', 'h']);
  });
  it('club et département', () => { expect(ids(defaultFilters({ france: true, clubIds: ['c2'] }))).toEqual(['c']); expect(ids(defaultFilters({ france: true, departments: ['34'] }))).toEqual(['c']); });
  it('périodes : cette semaine, ce week-end, 30 jours, dates libres', () => {
    expect(resolveRange({ preset: 'week', from: '', to: '' }, TODAY)).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(resolveRange({ preset: 'weekend', from: '', to: '' }, TODAY)).toEqual({ from: '2026-12-19', to: '2026-12-20' });
    expect(resolveRange({ preset: 'weekend', from: '', to: '' }, '2026-12-20')).toEqual({ from: '2026-12-20', to: '2026-12-20' });
    expect(resolveRange({ preset: '30d', from: '', to: '' }, TODAY)).toEqual({ from: '2026-12-14', to: '2027-01-13' });
    expect(ids(defaultFilters({ preset: 'weekend' }))).toEqual(['h', 'a']); expect(ids(defaultFilters({ from: '2026-12-25', to: '2026-12-31' }))).toEqual(['b']);
    expect(ids(defaultFilters({ france: true, from: '2027-01-01' }))).toEqual(['c']);
  });
  it('tri par distance', () => { expect(ids(defaultFilters({ sort: 'distance', france: true, place: { lat: 43.6108, lon: 3.8767, label: 'Montpellier' } }))[0]).toBe('c'); expect(ids(defaultFilters({ sort: 'distance', france: true, place: TOULOUSE })).slice(-1)).not.toEqual(['c']); });
});

describe('calendrier', () => {
  it('grille de décembre 2026 : lundi→dimanche, 5 semaines', () => {
    const g = monthGrid('2026-12'); expect(g).toHaveLength(5); expect(g[0][0].date).toBe('2026-11-30'); expect(g[0][0].inMonth).toBe(false); expect(g[4][6].date).toBe('2027-01-03'); expect(g.every(w => w.length === 7)).toBe(true);
    expect(monthGrid('2027-02')).toHaveLength(4); expect(startOfWeek('2026-12-20')).toBe('2026-12-14');
  });
  it('changement de mois, y compris autour de l’année', () => { expect(addMonths('2026-12', 1)).toBe('2027-01'); expect(addMonths('2027-01', -1)).toBe('2026-12'); expect(addMonths('2026-03', -12)).toBe('2025-03'); });
  it('regroupe par jour', () => { const m = byDay([{ ...T({ id: 'h', start_date: '2026-12-19', end_date: '2026-12-21' }), distance: 1 }, { ...T({ id: 'a' }), distance: 2 }]); expect(m.get('2026-12-20')?.length).toBe(2); expect(m.get('2026-12-21')?.length).toBe(1); expect(addDays('2026-12-31', 1)).toBe('2027-01-01'); });
});

describe('partage et agenda', () => {
  const t = T({ id: '3f2b8c1e-aaaa-4bbb-8ccc-0123456789ab', name: 'Open, de Noël; "test"', registration_url: 'https://exemple.fr/i' });
  it('adresse lisible, identifiant retrouvé', () => { const s = tournamentSlug(t, C[0]); expect(s).toMatch(/^p100-hommes-colomiers-2026-12-20-3f2b/); expect(idFromSlug(s)).toBe(t.id); expect(idFromSlug('demo-012')).toBe('demo-012'); expect(idFromSlug('n-importe-quoi')).toBeNull(); });
  it('ICS valide : journée entière, caractères échappés, lignes pliées', () => {
    const ics = buildIcs(t, C[0], 'https://www.coachpadeltoulouse.fr/x', new Date('2026-12-14T08:00:00Z'));
    expect(ics).toContain('BEGIN:VCALENDAR'); expect(ics).toContain('DTSTART;VALUE=DATE:20261220'); expect(ics).toContain('DTEND;VALUE=DATE:20261221'); expect(ics).toContain('Open\\, de Noël\; "test"'); expect(ics).toContain('\r\n');
    expect(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75)).toBe(true); expect(ics).toContain('DTSTAMP:20261214T080000Z');
  });
  it('liens Google Agenda et WhatsApp', () => { expect(googleCalendarUrl(t, C[0], 'https://x.fr')).toContain('dates=20261220%2F20261221'); expect(whatsappUrl(t, 'https://x.fr/a')).toContain('https://wa.me/?text='); });
});

describe('import CSV', () => {
  const csv = `id;nom;catégorie;type;club;ville;date;heure;prix;statut;lien\nA1;P100 Messieurs;P100;messieurs;Club Test;Toulouse;20/12/2026;9h30;25 €;ouvert;https://exemple.fr/1\nA2;P250 Dames;250;dames;Club Test;Toulouse;2027-01-10;;gratuit;;\nA3;Erreur;P999;hommes;;;2026-12-20;;;;\nA4;Date;P50;hommes;;;31/02/2026;;;;\nA5;Ancien;P1500;hommes;Club Test;Toulouse;2026-12-20;;;;`;
  it('lit les formats français, signale chaque erreur sans rien deviner', () => {
    const r = parseTournamentCsv(csv); expect(r.rows.map(x => x.external_id)).toEqual(['A1', 'A2', 'A5']);
    expect(r.rows[0]).toMatchObject({ event_type: 'hommes', start_date: '2026-12-20', start_time: '09:30', entry_fee: 25, registration_status: 'open' });
    expect(r.rows[1]).toMatchObject({ category: 'P250', entry_fee: 0, registration_status: 'unknown', start_time: null });
    expect(r.errors.map(e => e.line)).toEqual([4, 5]); expect(r.errors[0].message).toContain('Catégorie inconnue');
    expect(r.rows[2].warnings.join(' ')).toContain('n’existe pas à cette date');
  });
  it('exige les colonnes obligatoires et reconnaît séparateur, BOM et guillemets', () => {
    expect(parseTournamentCsv('nom;ville\nx;y').errors[0].message).toContain('Colonne obligatoire'); expect(parseTournamentCsv('﻿nom,categorie,type,date\n"Open, Noël",P100,mixte,2026-12-20').rows[0]).toMatchObject({ name: 'Open, Noël', event_type: 'mixte' });
    expect(toIsoDate('1/3/27')).toBe('2027-03-01'); expect(toTime('9h')).toBe('09:00'); expect(toTime('25:00')).toBeUndefined(); expect(toFee('12,5 €')).toBe(12.5); expect(toFee('abc')).toBeUndefined();
  });
});

describe('plan d’import', () => {
  const rows = parseTournamentCsv(`id;nom;categorie;type;club;ville;date;prix;statut\nA1;Open;P100;hommes;Club Colomiers;Colomiers;2026-12-20;30;complet\nA1;Open bis;P100;hommes;Club Colomiers;Colomiers;2026-12-20;30;complet\nB2;Nouveau;P250;femmes;Club Inconnu;Albi;2026-12-27;;ouvert`).rows;
  const stored = (o: Partial<StoredTournament>): StoredTournament => ({ ...T({ id: 'x1', external_id: 'A1', name: 'Open', club_id: 'c1', entry_fee: 25, registration_status: 'open' }), is_published: true, manual_fields: [], ...o });
  it('détecte création, mise à jour, doublon du fichier et nouveau club', () => {
    const p = planImport({ source: 'csv', rows, existing: [stored({})], clubs: C, today: TODAY });
    expect(p.counts).toMatchObject({ create: 1, update: 1, skip: 1 }); const u = p.items.find(i => i.kind === 'update')!;
    expect(u.changed.sort()).toEqual(['entry_fee', 'registration_status']); expect(p.newClubs).toMatchObject([{ name: 'Club Inconnu', city: 'Albi', postal_code: null }]);
    expect(p.items.find(i => i.kind === 'skip')!.reason).toContain('Doublon');
  });
  it('ne perd jamais une correction manuelle', () => {
    const p = planImport({ source: 'csv', rows: rows.slice(0, 1), existing: [stored({ manual_fields: ['entry_fee'] })], clubs: C, today: TODAY }); const u = p.items[0];
    expect(u.changed).toEqual(['registration_status']); expect(u.protectedFields).toEqual(['entry_fee']);
  });
  it('une saisie manuelle n’est jamais écrasée ; rapprochement par clé naturelle', () => {
    const p = planImport({ source: 'csv', rows: rows.slice(0, 1), existing: [stored({ source: 'manual', external_id: null })], clubs: C, today: TODAY }); expect(p.items[0]).toMatchObject({ kind: 'skip' });
  });
  it('annulations : seulement sur demande, seulement pour la même source et à venir', () => {
    const ex = [stored({ id: 'gone', external_id: 'Z9', name: 'Disparu', start_date: '2027-01-02', end_date: '2027-01-02' }), stored({ id: 'old', external_id: 'Z8', start_date: '2026-12-01', end_date: '2026-12-01' }), stored({ id: 'other', source: 'fft', external_id: 'Z7' })];
    expect(planImport({ source: 'csv', rows: [], existing: ex, clubs: C, today: TODAY }).counts.cancel).toBe(0);
    const p = planImport({ source: 'csv', rows: [], existing: ex, clubs: C, today: TODAY, markMissingCancelled: true }); expect(p.items.filter(i => i.kind === 'cancel').map(i => i.existingId)).toEqual(['gone']);
  });
});

describe('jeu de démonstration', () => {
  it('est entièrement fictif, étiqueté et cohérent', () => {
    const d = demoData(TODAY); expect(d.tournaments.length).toBeGreaterThan(30);
    expect(d.tournaments.every(t => t.is_demo && t.name.startsWith('[DÉMO]') && t.id.startsWith('demo-') && !t.registration_url && t.start_date > TODAY)).toBe(true);
    expect(d.clubs.every(c => c.name.startsWith('Club Démo'))).toBe(true); expect(d.tournaments.every(t => categoryValidOn(t.category, t.start_date))).toBe(true);
    expect(new Set(d.tournaments.map(t => t.id)).size).toBe(d.tournaments.length);
    expect(d.tournaments.filter(t => t.event_type === 'jeunes').every(t => !['P500', 'P1000', 'P2000', 'P3000'].includes(t.category))).toBe(true);
  });
});
