import { describe, it, expect } from 'vitest';
import { classifySource, deviceFromUA, isBot, sanitizeEvent } from '../src/lib/analytics';
const UA_M = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605 Mobile/15E148';
const UA_D = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const ev = (o: object = {}) => ({ v: 'abcdef0123456789', n: 'voucher_select', k: 'event', p: '/bon-cadeau', ...o });
describe('source et appareil', () => {
  it('utm_source prioritaire, alias, référents connus, direct, interne', () => {
    expect(classifySource('l.instagram.com', undefined)).toBe('instagram'); expect(classifySource('www.google.fr', '')).toBe('google'); expect(classifySource('', '')).toBeNull();
    expect(classifySource('www.coachpadeltoulouse.fr', '')).toBeNull(); expect(classifySource('google.com', 'IG')).toBe('instagram'); expect(classifySource('exemple-blog.fr', '')).toBe('exemple-blog.fr');
    expect(classifySource('m.facebook.com', '')).toBe('facebook'); expect(classifySource('', 'Newsletter Noël!')).toBe('newsletter nol');
  });
  it('appareil et robots', () => { expect(deviceFromUA(UA_M)).toBe('mobile'); expect(deviceFromUA(UA_D)).toBe('desktop'); expect(deviceFromUA('Mozilla/5.0 (iPad; CPU OS 17)')).toBe('tablet'); expect(isBot('Googlebot/2.1')).toBe(true); expect(isBot('')).toBe(true); expect(isBot(UA_M)).toBe(false); });
});
describe('validation des événements', () => {
  it('accepte un événement correct et nettoie le chemin', () => {
    const r = sanitizeEvent(ev({ p: '/bon-cadeau?utm_source=ig&x=1#a', r: 'l.instagram.com', x: { product: 'pack5' } }), UA_M);
    expect(r).toMatchObject({ vid: 'abcdef0123456789', name: 'voucher_select', path: '/bon-cadeau', src: 'instagram', device: 'mobile', props: { product: 'pack5' } });
  });
  it('un pageview impose le nom pageview', () => { expect(sanitizeEvent(ev({ k: 'pageview', n: 'x' }), UA_D)?.name).toBe('pageview'); });
  it('refuse : identifiant invalide, nom invalide, admin, trop de propriétés', () => {
    expect(sanitizeEvent(ev({ v: 'PAS HEX' }), UA_D)).toBeNull(); expect(sanitizeEvent(ev({ n: 'Nom Libre' }), UA_D)).toBeNull(); expect(sanitizeEvent(ev({ p: '/admin/jeux-concours' }), UA_D)).toBeNull();
    expect(sanitizeEvent(ev({ x: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1 } }), UA_D)).toBeNull(); expect(sanitizeEvent('nimporte', UA_D)).toBeNull();
  });
  it('refuse toute donnée personnelle (e-mail, téléphone) dans les propriétés ou le chemin', () => {
    expect(sanitizeEvent(ev({ x: { label: 'marie@test.fr' } }), UA_D)).toBeNull(); expect(sanitizeEvent(ev({ x: { label: '06 79 09 65 74' } }), UA_D)).toBeNull();
    expect(sanitizeEvent(ev({ p: '/mon-espace/marie@test.fr' }), UA_D)).toBeNull(); expect(sanitizeEvent(ev({ x: { label: 'rules' } }), UA_D)).not.toBeNull();
  });
});
