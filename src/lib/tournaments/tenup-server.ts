import 'server-only';
import { describeKeys, epreuvesFromFiche, parseTenupCards, searchPoints, tenupSearchBody, tenupToRows, type TenupQuery, type TenupTournament } from './tenup';
import type { SourceResult } from './sources';

/**
 * Appels Ten'Up, côté serveur uniquement. Désactivé par défaut : FFT_TENUP_ENABLED=1 pour l'activer ; FFT_IMPORT_DISABLED=1 = coupure d'urgence.
 * Zone : FFT_CENTER_LAT / FFT_CENTER_LNG / FFT_RADIUS_KM (défaut Toulouse, 100 km) ; horizon 4 mois. Appels peu fréquents (lancement manuel ou 1×/jour).
 * Aucune connexion, aucun CAPTCHA : uniquement la recherche publique. Si Ten'Up répond une erreur ou un blocage, on s'arrête (pas de contournement).
 */
const BASE = (process.env.FFT_TENUP_BASE || 'https://tenup.fft.fr').replace(/\/$/, '');
const API = `${BASE}/back/public/v1/tournois`;
const HEADERS = {
  Accept: 'application/json, text/plain, */*', 'Accept-Language': 'fr-FR,fr;q=0.9', 'Content-Type': 'application/json',
  Origin: 'https://tenup.fft.fr', Referer: 'https://tenup.fft.fr/recherche/tournois',
  'User-Agent': process.env.FFT_TENUP_USER_AGENT || 'CoachPadelToulouse/1.0 (+https://www.coachpadeltoulouse.fr)',
};
const PAGE = 500, MAX = 3000, MONTHS = 4;
const num = (v: string | undefined, d: number, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };

export const tenupEnabled = () => process.env.FFT_TENUP_ENABLED === '1' && process.env.FFT_IMPORT_DISABLED !== '1';

async function call(body: unknown): Promise<unknown> {
  const r = await fetch(API, { method: 'POST', headers: HEADERS, body: JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Ten'Up a répondu ${r.status}`);
  return r.json();
}

async function get(url: string): Promise<unknown> {
  const r = await fetch(url, { method: 'GET', headers: HEADERS, cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`Ten'Up a répondu ${r.status}`);
  return r.json();
}

export async function fetchTenup(): Promise<SourceResult> {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const end = new Date(`${today}T00:00:00Z`); end.setUTCMonth(end.getUTCMonth() + MONTHS);
  const q: TenupQuery = { lat: num(process.env.FFT_CENTER_LAT, 43.6045, -90, 90), lng: num(process.env.FFT_CENTER_LNG, 1.444, -180, 180), radius_km: num(process.env.FFT_RADIUS_KM, 100, 10, 300), from: today, to: end.toISOString().slice(0, 10) };
  const byId = new Map<string, TenupTournament>();
  let rawCard: unknown = null, rawFiche: unknown = null;
  for (const pt of searchPoints(q.lat, q.lng, q.radius_km)) {
    for (let from = 0; from < MAX; from += PAGE) {
      const raw = await call(tenupSearchBody({ ...q, lat: pt.lat, lng: pt.lng, radius_km: pt.r }, from, PAGE));
      if (!rawCard) rawCard = ((raw ?? {}) as { cards?: unknown[] }).cards?.[0] ?? null;
      const page = parseTenupCards(raw);
      for (const t of page.items) if (!byId.has(t.id)) byId.set(t.id, t);
      if (!page.items.length || from + PAGE >= page.total) break;
    }
  }
  const list = [...byId.values()].filter(t => t.start >= today);
  // Fiche détaillée de chaque tournoi (épreuves réelles) : 6 en parallèle, budget de temps ; sans fiche, repli sur le libellé.
  const t0 = Date.now(); let next = 0;
  const worker = async () => { while (next < list.length && Date.now() - t0 < 38000) { const t = list[next++]; try { const fiche = await get(`${API}/${encodeURIComponent(t.id)}/fiche-tournoi`); if (!rawFiche) rawFiche = fiche; const eps = epreuvesFromFiche(fiche); if (eps.length) t.epreuves = eps; } catch { /* repli libellé */ } } };
  await Promise.all(Array.from({ length: 6 }, worker));
  const errors: { line: number; message: string }[] = [];
  const diagnostic = [...describeKeys('carte', rawCard), ...describeKeys('fiche', rawFiche)].join('\n').slice(0, 3800);
  return { rows: tenupToRows(list, errors), errors, diagnostic };
}
