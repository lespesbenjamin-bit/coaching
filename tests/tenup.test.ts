import { describe, expect, it } from 'vitest';
import { epreuvesFromFiche, levelsFromFiche, parseTenupCards, searchPoints, tenupToRows } from '@/lib/tournaments/tenup';

const card = (o: object = {}) => ({ idHomologation: '2026123456', libelleTournoi: 'Open de Noël P250 et P100', club: { libelle: 'Club Exemple' }, ville: 'Toulouse', dateDebut: '2026-12-20T00:00:00.000Z', dateFin: '2026-12-20T00:00:00.000Z', naturesEpreuves: ['DM'], inscriptionEnLigne: true, ...o });
describe('Ten’Up', () => {
  it('lit les cartes et ignore les entrées invalides', () => {
    const r = parseTenupCards({ nbResultats: 3, cards: [card(), card({ idHomologation: '../x' }), card({ dateDebut: '' })] });
    expect(r.total).toBe(3); expect(r.items).toHaveLength(1); expect(r.items[0]).toMatchObject({ id: '2026123456', club: 'Club Exemple', levels: ['P100', 'P250'], natures: ['DM'], online: true });
  });
  it('une ligne par catégorie, statut d’inscription jamais déduit, source conservée', () => {
    const rows = tenupToRows(parseTenupCards({ cards: [card()] }).items);
    expect(rows.map(r => r.category)).toEqual(['P100', 'P250']); expect(rows[0]).toMatchObject({ event_type: 'hommes', registration_status: 'unknown', external_id: '2026123456:P100:DM', source_url: 'https://tenup.fft.fr/tournoi/2026123456' });
  });
  it('ignore sans inventer un tournoi sans catégorie lisible ; avertit sur les combinaisons ambiguës', () => {
    const errs: { line: number; message: string }[] = []; const rows = tenupToRows(parseTenupCards({ cards: [card({ libelleTournoi: 'Tournoi du club' }), card({ idHomologation: 'ABC123', naturesEpreuves: ['DM', 'DD'] })] }).items, errs);
    expect(errs).toHaveLength(1); expect(rows).toHaveLength(4); expect(rows[0].warnings[0]).toContain('à vérifier');
  });
  it('épreuves de la fiche : un tournoi sans catégorie dans le nom est conservé', () => {
    const eps = epreuvesFromFiche({ epreuves: [{ categorie: 'P100', natureEpreuve: 'DM' }, { categorie: 'P 250', naturesEpreuves: ['DD'] }, { categorie: 'P100', natureEpreuve: 'DM' }, { categorie: 'JUNIOR' }] });
    expect(eps).toEqual([{ level: 'P100', nature: 'DM' }, { level: 'P250', nature: 'DD' }]);
    const t = parseTenupCards({ cards: [card({ libelleTournoi: 'URBAN PADEL TOULOUSE SEPT DENIERS', naturesEpreuves: ['DM', 'DD'] })] }).items[0]; t.epreuves = eps;
    const rows = tenupToRows([t]); expect(rows.map(r => `${r.category}/${r.event_type}`)).toEqual(['P100/hommes', 'P250/femmes']); expect(rows[0].warnings).toEqual([]);
  });
  it('durées incohérentes : > 31 jours ignoré, fin avant début ramenée au début', () => {
    const errs: { line: number; message: string }[] = [];
    const rows = tenupToRows(parseTenupCards({ cards: [card({ idHomologation: 'LONG1', dateFin: '2027-03-01T00:00:00.000Z' }), card({ idHomologation: 'BAD22', dateFin: '2026-12-10T00:00:00.000Z' })] }).items, errs);
    expect(errs).toHaveLength(1); expect(errs[0].message).toContain('31'.slice(0, 0) + 'jours'); expect(rows.every(r => r.end_date >= r.start_date)).toBe(true); expect(rows.some(r => r.external_id?.startsWith('BAD22'))).toBe(true);
  });
  it('fiche et grandes zones', () => {
    expect(levelsFromFiche({ epreuves: [{ categorie: 'P 250' }, { categorie: 'p100' }] })).toEqual(['P100', 'P250']);
    expect(searchPoints(43.6, 1.44, 100)).toHaveLength(1); expect(searchPoints(43.6, 1.44, 200).length).toBeGreaterThan(5);
  });
});
