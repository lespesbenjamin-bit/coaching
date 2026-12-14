import type { Place } from './types';

/** Distance à vol d'oiseau en km (formule de haversine). */
export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371.0088, rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const TOULOUSE: Place = { lat: 43.6045, lon: 1.4442, label: 'Toulouse (31)' };

/** Repli hors ligne si l'API officielle des communes ne répond pas : grandes villes d'Occitanie et de France (coordonnées du centre). */
export const FALLBACK_CITIES: Place[] = [
  TOULOUSE, { lat: 43.6112, lon: 1.3367, label: 'Colomiers (31)' }, { lat: 43.6376, lon: 1.3902, label: 'Blagnac (31)' }, { lat: 43.5297, lon: 1.4986, label: 'Labège (31)' },
  { lat: 43.5528, lon: 1.4756, label: 'Ramonville-Saint-Agne (31)' }, { lat: 43.6004, lon: 1.3069, label: 'Plaisance-du-Touch (31)' }, { lat: 43.5, lon: 1.35, label: 'Muret (31)' },
  { lat: 43.8492, lon: 1.4122, label: 'Castelnau-d’Estrétefonds (31)' }, { lat: 43.6064, lon: 1.4478, label: 'Toulouse centre (31)' }, { lat: 43.9283, lon: 2.1480, label: 'Albi (81)' },
  { lat: 43.6044, lon: 2.2396, label: 'Castres (81)' }, { lat: 44.0178, lon: 1.3548, label: 'Montauban (82)' }, { lat: 43.6410, lon: 0.5849, label: 'Auch (32)' },
  { lat: 43.2951, lon: 0.3706, label: 'Tarbes (65)' }, { lat: 43.0959, lon: 0.0447, label: 'Lourdes (65)' }, { lat: 43.1242, lon: 1.6050, label: 'Foix (09)' },
  { lat: 43.2130, lon: 2.3491, label: 'Carcassonne (11)' }, { lat: 43.1836, lon: 3.0042, label: 'Narbonne (11)' }, { lat: 42.6887, lon: 2.8948, label: 'Perpignan (66)' },
  { lat: 43.6108, lon: 3.8767, label: 'Montpellier (34)' }, { lat: 43.3440, lon: 3.2158, label: 'Béziers (34)' }, { lat: 43.8367, lon: 4.3601, label: 'Nîmes (30)' },
  { lat: 44.3500, lon: 2.5750, label: 'Rodez (12)' }, { lat: 44.4492, lon: 1.4411, label: 'Cahors (46)' }, { lat: 44.5180, lon: 3.5000, label: 'Mende (48)' },
  { lat: 44.8378, lon: -0.5792, label: 'Bordeaux (33)' }, { lat: 43.2951, lon: -0.3708, label: 'Pau (64)' }, { lat: 43.4929, lon: -1.4748, label: 'Bayonne (64)' },
  { lat: 45.7640, lon: 4.8357, label: 'Lyon (69)' }, { lat: 43.2965, lon: 5.3698, label: 'Marseille (13)' }, { lat: 43.7102, lon: 7.2620, label: 'Nice (06)' },
  { lat: 47.2184, lon: -1.5536, label: 'Nantes (44)' }, { lat: 48.5734, lon: 7.7521, label: 'Strasbourg (67)' }, { lat: 50.6292, lon: 3.0573, label: 'Lille (59)' },
  { lat: 48.8566, lon: 2.3522, label: 'Paris (75)' },
];
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const searchFallbackCities = (q: string, limit = 6) => { const n = norm(q); return n ? FALLBACK_CITIES.filter(c => norm(c.label).includes(n)).slice(0, limit) : []; };

type ApiCommune = { nom: string; centre?: { coordinates: [number, number] }; codesPostaux?: string[]; departement?: { code: string } };
/** Convertit la réponse de l'API officielle geo.api.gouv.fr (communes) en lieux ; ignore les communes sans coordonnées. */
export function placesFromApi(rows: unknown): Place[] {
  if (!Array.isArray(rows)) return [];
  const out: Place[] = [];
  for (const r of rows as ApiCommune[]) {
    const c = r?.centre?.coordinates; if (!r?.nom || !Array.isArray(c) || c.length < 2 || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue;
    out.push({ lat: c[1], lon: c[0], label: `${r.nom}${r.departement?.code ? ` (${r.departement.code})` : ''}` });
  }
  return out;
}
/** Recherche de communes par nom ou code postal (API Géo, gratuite et sans clé, appelée depuis le navigateur). Repli local en cas d'échec. */
export async function searchPlaces(q: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<Place[]> {
  const t = q.trim(); if (t.length < 2) return [];
  const isCp = /^\d{5}$/.test(t);
  const url = `https://geo.api.gouv.fr/communes?${isCp ? 'codePostal' : 'nom'}=${encodeURIComponent(t)}&fields=nom,centre,codesPostaux,departement&boost=population&limit=7`;
  try {
    const res = await fetcher(url, { signal }); if (!res.ok) throw new Error(String(res.status));
    const places = placesFromApi(await res.json()); return places.length ? places : searchFallbackCities(t);
  } catch (e) { if ((e as Error)?.name === 'AbortError') throw e; return searchFallbackCities(t); }
}

/** Premier résultat d'un géocodage (GeoJSON de la Géoplateforme / API Adresse) → coordonnées, ou null. */
export function coordsFromGeocode(json: unknown): { lat: number; lon: number } | null {
  const c = (json as { features?: { geometry?: { coordinates?: unknown[] } }[] })?.features?.[0]?.geometry?.coordinates;
  return Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number' && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? { lat: c[1] as number, lon: c[0] as number } : null;
}
/** Géocode une adresse (serveur). Services publics gratuits de l'État ; en cas d'échec, null (la saisie manuelle reste possible). */
export async function geocodeAddress(q: string, fetcher: typeof fetch = fetch): Promise<{ lat: number; lon: number } | null> {
  for (const base of ['https://data.geopf.fr/geocodage/search', 'https://api-adresse.data.gouv.fr/search/']) {
    try { const r = await fetcher(`${base}?q=${encodeURIComponent(q)}&limit=1`, { signal: AbortSignal.timeout(6000) }); if (r.ok) { const c = coordsFromGeocode(await r.json()); if (c) return c; } } catch { /* service suivant */ }
  }
  return null;
}
