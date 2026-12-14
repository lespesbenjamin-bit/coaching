import { describe, expect, it } from 'vitest';
import { clubForm, manualDiff, tournamentForm } from '@/lib/tournaments/validation';
import { coordsFromGeocode, geocodeAddress } from '@/lib/tournaments/geo';

const base = { name: 'Open de Noël', category: 'p250', event_type: 'hommes', age_category: '', club_id: '', start_date: '2026-12-20', end_date: '', start_time: '9h30', registration_deadline: '', registration_url: '', source_url: '', registration_status: 'open', entry_fee: '25,5', number_of_pairs: '', description: '' };
describe('formulaire tournoi', () => {
  it('normalise les champs vides, la catégorie, l’heure et le prix', () => {
    const r = tournamentForm.safeParse({ ...base, is_published: 'on' }); expect(r.success).toBe(true);
    expect(r.success && r.data).toMatchObject({ category: 'P250', start_time: '09:30', entry_fee: 25.5, club_id: null, end_date: null, number_of_pairs: null, is_published: true, is_cancelled: false });
  });
  it('refuse catégorie inconnue, dates incohérentes, lien dangereux, club invalide', () => {
    const err = (o: object) => { const r = tournamentForm.safeParse({ ...base, ...o }); return r.success ? null : r.error.issues[0].message; };
    expect(err({ category: 'P999' })).toBe('Catégorie FFT inconnue'); expect(err({ end_date: '2026-12-19' })).toContain('précède'); expect(err({ end_date: '2027-03-01' })).toContain('31 jours');
    expect(err({ registration_url: 'javascript:alert(1)' })).toContain('https'); expect(err({ club_id: 'abc' })).toBe('Club invalide'); expect(err({ start_time: '25:99' })).toContain('Heure'); expect(err({ entry_fee: 'beaucoup' })).toContain('Prix');
    expect(err({ age_category: 'U99' })).toContain('âge');
  });
});
describe('corrections manuelles', () => {
  it('ne protège que les champs réellement modifiés, en conservant les précédents', () => {
    const ex = { name: 'A', category: 'P100', entry_fee: 20, start_time: '09:00', manual_fields: ['description'] } as never;
    const d = manualDiff(ex, { name: 'A', category: 'P100', entry_fee: 30, start_time: '09:00' }); expect(d.changed).toContain('entry_fee'); expect(d.changed).not.toContain('name'); expect(d.manual_fields).toEqual(expect.arrayContaining(['description', 'entry_fee']));
  });
});
describe('clubs et géocodage', () => {
  it('coordonnées en paire, virgule décimale acceptée', () => {
    expect(clubForm.safeParse({ name: 'Club', latitude: '43,6', longitude: '1,44' }).success).toBe(true);
    expect(clubForm.safeParse({ name: 'Club', latitude: '43,6', longitude: '' }).success).toBe(false); expect(clubForm.safeParse({ name: 'Club', postal_code: '3100' }).success).toBe(false);
  });
  it('lit un GeoJSON et passe au service suivant en cas d’échec', async () => {
    expect(coordsFromGeocode({ features: [{ geometry: { coordinates: [1.44, 43.6] } }] })).toEqual({ lat: 43.6, lon: 1.44 }); expect(coordsFromGeocode({ features: [] })).toBeNull();
    let n = 0; const f = (async () => { n++; if (n === 1) throw new Error('KO'); return { ok: true, json: async () => ({ features: [{ geometry: { coordinates: [3.87, 43.61] } }] }) }; }) as unknown as typeof fetch;
    expect(await geocodeAddress('Montpellier', f)).toEqual({ lat: 43.61, lon: 3.87 }); expect(n).toBe(2);
  });
});
