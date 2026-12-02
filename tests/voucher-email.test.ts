import { describe, it, expect } from 'vitest';
import { voucherEmailHtml, voucherEmailText, voucherEmailSubject } from '../src/lib/voucher-email';
import { contestEmailHtml } from '../src/lib/contests';
const v = { code: 'ABCDEFGHJK', label: '5 cours individuels', buyer_name: 'Marie <Dupont>', recipient_name: 'Alexandre', expires_at: '2027-05-29T10:00:00Z' };
describe('e-mail de la carte cadeau', () => {
  it('contient code, validité, étapes, bouton, charte ; échappe le HTML ; jamais le montant', () => {
    const h = voucherEmailHtml(v, 'https://x.fr', '');
    for (const t of ['ABCDE-FGHJK', '29 mai 2027', 'Comment ça marche', 'https://x.fr/bon-cadeau/utiliser', 'Alexandre', '#d9ff3f', 'https://x.fr/img/email-bon-cadeau.jpg']) expect(h).toContain(t);
    expect(h).not.toContain('<Dupont>'); expect(h).not.toMatch(/200 €|€/);
  });
  it('bloc jeu concours inclus avec les numéros, absent sinon', () => {
    const c = { email_title: 'Et si Noël vous réservait une surprise ?', email_text: 'Grâce à votre achat…', prize_label: '10 heures', draw_at: '2026-12-26T11:00:00Z', rules_url: '/reglement-jeu-concours' };
    expect(voucherEmailHtml(v, 'https://x.fr', contestEmailHtml(c, ['NOEL26-0001', 'NOEL26-0002'], 'https://x.fr'))).toContain('NOEL26-0002');
    expect(voucherEmailHtml(v, 'https://x.fr', '')).not.toContain('NOEL26');
  });
  it('objet et version texte', () => { expect(voucherEmailSubject({ recipient_name: 'Paul' })).toContain('Paul'); expect(voucherEmailSubject({ recipient_name: null })).toContain('prêt'); expect(voucherEmailText(v, 'https://x.fr')).toContain('ABCDE-FGHJK'); });
});
