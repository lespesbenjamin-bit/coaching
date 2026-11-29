import { describe, it, expect } from 'vitest';
import { insights, pct, fmtPct, type Summary, type Funnels } from '../src/lib/stats';
const S = (o: Partial<Summary> = {}): Summary => ({ visits: 200, pageviews: 400, daily: [], pages: [], sources: [], devices: [], campaigns: [], ctas: [], scroll: [], ...o });
const F = (v: number[], o: Partial<Funnels['voucher']> = {}): Funnels => ({ voucher: { steps: v, stopped_at: {}, cancelled: 0, rules_clicks: 0, by_product: [], paid_total: v[5], revenue_cents: 0, ...o }, booking: { steps: [0, 0, 0, 0, 0], stopped_at: {}, by_type: [], created_total: 0 } });
describe('calculs', () => { it('pourcentages', () => { expect(pct(1, 3)).toBe(33.3); expect(pct(1, 0)).toBe(0); expect(fmtPct(1, 4)).toBe('25 %'); expect(fmtPct(1, 0)).toBe('—'); }); });
describe('recommandations', () => {
  it('peu de données : une seule info, pas de conclusion', () => { const r = insights(S(), F([10, 2, 1, 1, 0, 0])); expect(r).toHaveLength(1); expect(r[0].level).toBe('info'); });
  it('peu de formules choisies', () => { expect(insights(S(), F([100, 20, 15, 12, 10, 8])).some(i => /formule/.test(i.title))).toBe(true); });
  it('abandon aux coordonnées', () => { expect(insights(S(), F([100, 60, 50, 40, 10, 8])).some(i => /coordonnées/.test(i.title))).toBe(true); });
  it('paiements qui n’aboutissent pas', () => { const r = insights(S(), F([100, 60, 50, 40, 30, 10], { cancelled: 12 })); expect(r.some(i => /Payer/.test(i.title) && /12 retours annulés/.test(i.detail))).toBe(true); });
  it('bon parcours : aucune alerte', () => { expect(insights(S(), F([100, 70, 60, 55, 50, 45])).filter(i => i.level === 'alerte')).toHaveLength(0); });
  it('meilleure source et source sans achat', () => {
    const r = insights(S({ sources: [{ src: 'instagram', visits: 80, voucher_visits: 60, paid: 6, booking_visits: 0, booked: 0 }, { src: 'google', visits: 50, voucher_visits: 40, paid: 0, booking_visits: 0, booked: 0 }] }), F([100, 70, 60, 55, 50, 45]));
    expect(r.some(i => /Instagram est votre meilleure source/.test(i.title))).toBe(true); expect(r.some(i => /Google.*aucun achat/.test(i.title))).toBe(true);
  });
  it('mobile bien moins performant', () => { expect(insights(S({ devices: [{ device: 'mobile', visits: 100, voucher_visits: 80, paid: 1 }, { device: 'desktop', visits: 60, voucher_visits: 40, paid: 6 }] }), F([100, 70, 60, 55, 50, 45])).some(i => /mobile/i.test(i.title))).toBe(true); });
  it('évolution par rapport à la période précédente', () => { expect(insights(S({ visits: 300 }), F([100, 70, 60, 55, 50, 45]), S({ visits: 100 })).some(i => /en hausse de 200 %/.test(i.title))).toBe(true); });
});
