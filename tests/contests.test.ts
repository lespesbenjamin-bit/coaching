import { describe, it, expect } from 'vitest';
import { contestEmailHtml, drawTickets, toCsv, csvCell, publicName, maskEmail, isOpen, chancesLabel } from '../src/lib/contests';

const c = { email_title: 'Et si Noël vous réservait une surprise ?', email_text: 'Grâce à votre achat, vous participez automatiquement à notre grand jeu concours pour tenter de remporter 10 heures de coaching padel.', prize_label: '10 heures de coaching individuel', draw_at: '2026-12-26T11:00:00Z', rules_url: '/reglement-jeu-concours' };
describe('e-mail jeu concours', () => {
  it('contient titre, texte, chances, numéros, lot, date, règlement, mention de conservation', () => {
    const h = contestEmailHtml(c, ['NOEL26-0001', 'NOEL26-0002', 'NOEL26-0003'], 'https://x.fr');
    for (const t of ['Et si Noël vous réservait une surprise ?', 'vous participez automatiquement', '3 chances au tirage au sort', 'NOEL26-0001', 'NOEL26-0003', '10 heures de coaching individuel', '26 décembre 2026', 'https://x.fr/reglement-jeu-concours', 'Conservez précieusement cet e-mail']) expect(h).toContain(t);
  });
  it('rien sans ticket ; échappe le HTML', () => {
    expect(contestEmailHtml(c, [], 'https://x.fr')).toBe('');
    expect(contestEmailHtml({ ...c, prize_label: '<b>x</b>' }, ['A-1'], 'https://x.fr')).not.toContain('<b>x</b>');
  });
  it('pluriel', () => { expect(chancesLabel(1)).toBe('1 chance au tirage au sort'); expect(chancesLabel(5)).toBe('5 chances au tirage au sort'); });
});
describe('tirage', () => {
  const T = (id: string, e: string) => ({ id, buyer_email_norm: e });
  it('tire le bon nombre, une personne une seule fois', () => {
    const pool = [T('1', 'a'), T('2', 'a'), T('3', 'a'), T('4', 'b'), T('5', 'c')];
    for (let i = 0; i < 200; i++) { const r = drawTickets(pool, 3); expect(new Set(r.map(x => x.buyer_email_norm)).size).toBe(r.length); expect(r.length).toBe(3); }
  });
  it('s\'arrête quand il n\'y a plus de personnes', () => { expect(drawTickets([T('1', 'a'), T('2', 'a')], 3).length).toBe(1); expect(drawTickets([], 1)).toEqual([]); });
  it('uniforme : chaque ticket sort ~ aussi souvent (CSPRNG)', () => {
    const pool = Array.from({ length: 5 }, (_, i) => T(String(i), 'e' + i)); const n = [0, 0, 0, 0, 0]; const N = 20000;
    for (let i = 0; i < N; i++) n[Number(drawTickets(pool, 1)[0].id)]++;
    for (const k of n) expect(Math.abs(k / N - 0.2)).toBeLessThan(0.02);
  });
  it('la pondération par tickets est respectée (3 tickets = 3× plus de chances)', () => {
    const pool = [T('a1', 'a'), T('a2', 'a'), T('a3', 'a'), T('b1', 'b')]; let a = 0; const N = 20000;
    for (let i = 0; i < N; i++) if (drawTickets(pool, 1)[0].buyer_email_norm === 'a') a++;
    expect(Math.abs(a / N - 0.75)).toBeLessThan(0.02);
  });
  it('le générateur injecté est utilisé (déterministe pour les tests)', () => { expect(drawTickets([T('1', 'a'), T('2', 'b')], 1, () => 1)[0].id).toBe('2'); });
});
describe('exports', () => {
  it('CSV : séparateur ;, BOM, guillemets, injection de formule neutralisée', () => {
    const s = toCsv(['a', 'b'], [['x;y', '=CMD()'], ['"q"', '+1']]);
    expect(s.startsWith('﻿')).toBe(true); expect(s).toContain('"x;y"'); expect(s).toContain("'=CMD()"); expect(s).toContain('"""q"""'); expect(csvCell('@a')).toBe("'@a");
  });
  it('liste publique : identités masquées', () => { expect(publicName('marie dupont')).toBe('marie D.'); expect(maskEmail('marie@gmail.com')).toBe('m***@gmail.com'); });
});
describe('période', () => {
  const k = { status: 'active' as const, starts_at: '2026-11-29T16:00:00Z', closes_at: '2026-12-24T22:59:59Z' };
  it('avant / pendant / après', () => { expect(isOpen(k, new Date('2026-11-29T15:59:59Z'))).toBe(false); expect(isOpen(k, new Date('2026-12-01T10:00:00Z'))).toBe(true); expect(isOpen(k, new Date('2026-12-24T23:00:00Z'))).toBe(false); expect(isOpen({ ...k, status: 'closed' }, new Date('2026-12-01T10:00:00Z'))).toBe(false); });
});
import { parisLocalToIso, paris } from '../src/lib/contests';
describe('heure de Paris', () => {
  it('hiver (UTC+1) et été (UTC+2)', () => { expect(parisLocalToIso('2026-11-29T17:00')).toBe('2026-11-29T16:00:00.000Z'); expect(parisLocalToIso('2026-07-01T12:00')).toBe('2026-07-01T10:00:00.000Z'); expect(paris('2026-12-24T22:59:00Z')).toBe('2026-12-24T23:59'); expect(parisLocalToIso('n’importe quoi')).toBeNull(); });
});
import { winnerEmailHtml, CONTACT_EMAIL } from '../src/lib/contests';
describe('e-mail gagnant', () => {
  it('numéro, lot, délai de 15 jours, règlement ; échappe le HTML', () => {
    const h = winnerEmailHtml({ name: 'Marie <b>Dupont', code: 'NOEL26-0007', prize: '10 heures de coaching individuel', contest: 'X', rulesUrl: 'https://x.fr/r', role: 'winner' });
    for (const t of ['Bonjour', 'NOEL26-0007', '10 heures de coaching individuel', 'sous 15 jours', 'https://x.fr/r']) expect(h).toContain(t);
    expect(h).not.toContain('<b>Dupont'); expect(CONTACT_EMAIL).toContain('@');
    expect(winnerEmailHtml({ name: 'A', code: 'N-1', prize: 'p', contest: 'c', rulesUrl: 'u', role: 'substitute' })).toContain('désigné');
  });
});
