import { describe, expect, it } from 'vitest';
import { levelsFromFiche, parseTenupCards, searchPoints, tenupToRows } from '@/lib/tournaments/tenup';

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
  it('fiche et grandes zones', () => {
    expect(levelsFromFiche({ epreuves: [{ categorie: 'P 250' }, { categorie: 'p100' }] })).toEqual(['P100', 'P250']);
    expect(searchPoints(43.6, 1.44, 100)).toHaveLength(1); expect(searchPoints(43.6, 1.44, 200).length).toBeGreaterThan(5);
  });
});
