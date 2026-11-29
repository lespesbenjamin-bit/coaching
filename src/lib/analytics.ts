import { z } from 'zod';

/** Mesure d'audience anonyme : fonctions pures (validation, source, appareil), testées dans tests/analytics.test.ts. */
export type Device = 'mobile' | 'tablet' | 'desktop' | 'other';
export const deviceFromUA = (ua: string): Device => /ipad|tablet|kindle|silk|(android(?!.*mobile))/i.test(ua) ? 'tablet' : /mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua) ? 'mobile' : /windows|macintosh|linux|cros|x11/i.test(ua) ? 'desktop' : 'other';
export const isBot = (ua: string) => !ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|facebookexternalhit|whatsapp\//i.test(ua);

const UTM_ALIAS: Record<string, string> = { ig: 'instagram', insta: 'instagram', fb: 'facebook', wa: 'whatsapp', gg: 'google', yt: 'youtube', tt: 'tiktok' };
const HOSTS: [RegExp, string][] = [[/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)(facebook|fb)\.com$|^l\.facebook\.com$/, 'facebook'], [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo'], [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'], [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'linkedin'], [/(^|\.)youtube\.com$|^youtu\.be$/, 'youtube'], [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x']];
const clean = (s: string | undefined, max: number) => { const v = (s ?? '').toLowerCase().replace(/[^a-z0-9._:\- ]/g, '').trim().slice(0, max); return v || null; };
/** Source de la visite : paramètre utm_source en priorité, sinon site référent ; null = accès direct ou interne. */
export function classifySource(refHost: string | undefined, utmSource: string | undefined, selfHost = 'coachpadeltoulouse.fr'): string | null {
  const u = clean(utmSource, 40); if (u) return UTM_ALIAS[u] ?? u;
  const h = clean(refHost, 80)?.replace(/^www\./, ''); if (!h) return null;
  if (h === selfHost || h.endsWith('.' + selfHost) || h === 'localhost') return null;
  for (const [re, name] of HOSTS) if (re.test(h)) return name;
  return h.slice(0, 40);
}

const prop = z.union([z.string().max(60), z.number().finite(), z.boolean()]);
export const trackInput = z.object({
  v: z.string().regex(/^[a-f0-9]{8,32}$/), n: z.string().regex(/^[a-z0-9_]{1,40}$/), k: z.enum(['pageview', 'event']).default('event'),
  p: z.string().max(300), r: z.string().max(120).optional(), us: z.string().max(60).optional(), um: z.string().max(60).optional(), uc: z.string().max(80).optional(),
  x: z.record(z.string().regex(/^[a-z0-9_]{1,20}$/), prop).refine(o => Object.keys(o).length <= 6).optional(),
});
export type TrackRow = { vid: string; kind: 'pageview' | 'event'; name: string; path: string; src: string | null; medium: string | null; campaign: string | null; device: Device; props: Record<string, string | number | boolean> };

/** Valide et nettoie un événement. Refuse (null) tout ce qui ressemblerait à une donnée personnelle (e-mail, téléphone) dans le chemin ou les propriétés. */
export function sanitizeEvent(body: unknown, ua: string): TrackRow | null {
  const p = trackInput.safeParse(body); if (!p.success) return null; const d = p.data;
  const path = (d.p.split(/[?#]/)[0] || '/').slice(0, 160); if (!path.startsWith('/') || /admin/i.test(path)) return null;
  const pii = /@|\+?\d[\d .-]{8,}\d/; const props: TrackRow['props'] = {};
  for (const [k, val] of Object.entries(d.x ?? {})) { if (typeof val === 'string' && pii.test(val)) return null; props[k] = typeof val === 'string' ? val.slice(0, 60) : val; }
  if (pii.test(path)) return null;
  return { vid: d.v, kind: d.k, name: d.k === 'pageview' ? 'pageview' : d.n, path, src: classifySource(d.r, d.us), medium: clean(d.um, 40), campaign: clean(d.uc, 60), device: deviceFromUA(ua), props };
}
