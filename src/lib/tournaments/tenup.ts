import type { EventType } from './types';
import type { ImportRow } from './csv';

/**
 * Lecture de la recherche publique Ten'Up (FFT) — même méthode que dans « Pôle Jeune / Padel Coach Hub » (ACADEMIE-JEUNES : src/lib/fft.ts).
 * Ce fichier ne fait AUCUN appel réseau (voir tenup-server.ts). Seule la recherche publique, sans compte, est utilisée.
 */
export type Nature = 'DM' | 'DD' | 'DX';
export type TenupTournament = { id: string; name: string; club: string; city: string; start: string; end: string; natures: Nature[]; levels: string[]; online: boolean; url: string; epreuves?: Epreuve[]; venue?: Venue | null; description?: string | null };
export type Epreuve = { level: string; nature: Nature | null; fee?: number | null; open?: boolean; draw?: number | null };
export type Venue = { lat: number | null; lon: number | null; address: string | null; postal_code: string | null };
export type Fiche = { epreuves: Epreuve[]; venue: Venue | null; description: string | null };
export type TenupQuery = { lat: number; lng: number; radius_km: number; from: string; to: string };

const LEVEL_ORDER = ['P25', 'P50', 'P100', 'P250', 'P500', 'P1000', 'P1500', 'P2000', 'P3000'];
const LEVEL_RE = /\bP\s?(25|50|100|250|500|1000|1500|2000|3000)\b/gi;
const TYPE_OF: Record<Nature, EventType> = { DM: 'hommes', DD: 'femmes', DX: 'mixte' };
export const TENUP_MAX_RADIUS = 100;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export const sortLevels = (l: Iterable<string>) => [...new Set(l)].filter(x => LEVEL_ORDER.includes(x)).sort((a, b) => LEVEL_ORDER.indexOf(a) - LEVEL_ORDER.indexOf(b));
export const levelsFromLabel = (label: string) => sortLevels([...(label || '').matchAll(LEVEL_RE)].map(m => `P${m[1]}`));
export const tenupUrl = (id: string) => `https://tenup.fft.fr/tournoi/${encodeURIComponent(id)}`;

export function toDay(v: unknown): string {
  const x = str(v); if (!x) return '';
  let m = x.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(x)) { const d = new Date(x); if (!isNaN(d.getTime())) return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d); }
  m = x.match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : '';
}

export function tenupSearchBody(q: TenupQuery, from: number, size: number) {
  return { pratique: 'PADEL', from, size, lat: q.lat, lng: q.lng, distance: q.radius_km, dateDebut: `${q.from}T00:00:00.000Z`, dateFin: `${q.to}T00:00:00.000Z`,
    type: [], codeClub: null, ligues: [], comites: [], utiliserMesDonnees: false, naturesEpreuves: [], typesEpreuves: [], naturesTerrains: [], categoriesJeu: [], categoriesAge: [], familles: [],
    tournoiInterne: false, classements: [], inscriptionEnLigne: null, paiementEnLigne: null, filtres: true, sort: 'DISTANCE' };
}

export function parseTenupCards(data: unknown): { total: number; items: TenupTournament[] } {
  const d = (data ?? {}) as { nbResultats?: number; cards?: Record<string, unknown>[] }; const items: TenupTournament[] = [];
  for (const c of d.cards ?? []) {
    const id = str(c.idHomologation); if (!/^[A-Za-z0-9_-]{3,40}$/.test(id)) continue;
    const name = (str(c.libelleTournoi) || 'Tournoi').slice(0, 160); const club = (c.club as { libelle?: string } | null) ?? {};
    const natures = ((c.naturesEpreuves as unknown[]) ?? []).filter((n): n is Nature => n === 'DM' || n === 'DD' || n === 'DX'); const start = toDay(c.dateDebut); if (!start) continue;
    items.push({ id, name, club: str(club.libelle).slice(0, 160), city: str(c.ville).slice(0, 160), start, end: toDay(c.dateFin) || start, natures: [...new Set(natures)], levels: levelsFromLabel(name), online: c.inscriptionEnLigne === true, url: tenupUrl(id) });
  }
  return { total: typeof d.nbResultats === 'number' ? d.nbResultats : items.length, items };
}
export function levelsFromFiche(data: unknown): string[] {
  const d = (data ?? {}) as { epreuves?: Record<string, unknown>[] };
  return sortLevels((d.epreuves ?? []).map(e => str(e.categorie).replace(/\s+/g, '').toUpperCase()));
}
/** Texte brut d'une description HTML de Ten'Up : sans balises, sans e-mails ni numéros de téléphone (données de personnes), 900 caractères au plus. */
export function cleanDescription(html: unknown): string | null {
  const raw = str(html); if (!raw) return null;
  const txt = raw.replace(/<\s*(br|\/p|\/li|\/div)\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '').replace(/(?:\+33|0033|\b0)\s?[1-9](?:[\s.-]?\d{2}){4}\b/g, '')
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  return txt ? txt.slice(0, 900) : null;
}
/** Heure de début lue dans le libellé (« 12H00 », « 18 H », « 9h30 »), null si absente. */
export function timeFromLabel(label: string): string | null {
  const m = /(?:^|[^\d])([01]?\d|2[0-3])\s?[Hh]\s?([0-5]\d)?(?!\d)/.exec(label || ''); if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2] ?? '00'}`;
}
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
/** Fiche détaillée : épreuves (catégorie, nature, tarif, état des inscriptions), lieu (GPS, adresse) et description. Aucune donnée de personne (juge-arbitre, correspondant) n'est lue. */
export function parseFiche(data: unknown): Fiche {
  const d = (data ?? {}) as { epreuves?: Record<string, unknown>[]; tournoi?: Record<string, unknown> };
  const epreuves: Epreuve[] = []; const seen = new Set<string>();
  for (const e of d.epreuves ?? []) {
    const level = str(e.categorie).replace(/\s+/g, '').toUpperCase(); if (!LEVEL_ORDER.includes(level)) continue;
    const n = str(e.nature).toUpperCase(); let nature: Nature | null = n === 'DM' || n === 'DD' || n === 'DX' ? n : null;
    if (!nature) { const found = Object.values(e).flatMap(v => (typeof v === 'string' ? [v.trim().toUpperCase()] : Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map(x => x.trim().toUpperCase()) : [])).filter((v): v is Nature => v === 'DM' || v === 'DD' || v === 'DX'); nature = found.length === 1 ? found[0] : null; }
    const k = `${level}:${nature}`; if (seen.has(k)) continue; seen.add(k);
    const fee = num(e.tarifAdulte), draw = num(e.nbPairesTabFin);
    epreuves.push({ level, nature, fee: fee !== null && fee >= 0 && fee < 1000 ? fee : null, open: e.estInscriptionOuverte === true, draw: draw && draw > 0 ? draw : null });
  }
  const t = d.tournoi; let venue: Venue | null = null;
  if (t) {
    const lat = num(t.latitude), lon = num(t.longitude); const ok = lat !== null && lon !== null && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 && !(lat === 0 && lon === 0);
    const cp = str(t.codePostal); venue = { lat: ok ? lat : null, lon: ok ? lon : null, address: str(t.adresse1 ?? t.adresse2).slice(0, 200) || (str(t.adresse2).slice(0, 200) || null), postal_code: /^\d{5}$/.test(cp) ? cp : null };
  }
  return { epreuves, venue, description: cleanDescription(t?.description) };
}
export const epreuvesFromFiche = (data: unknown): Epreuve[] => parseFiche(data).epreuves;

/** Ten'Up limite le rayon : grande zone = cercle central + couronne de points. */
export function searchPoints(lat: number, lng: number, radius: number) {
  const pts = [{ lat, lng, r: Math.min(radius, TENUP_MAX_RADIUS) }]; if (radius <= TENUP_MAX_RADIUS) return pts;
  const ring = radius - TENUP_MAX_RADIUS * 0.8, n = Math.min(10, Math.max(6, Math.ceil((2 * Math.PI * ring) / (TENUP_MAX_RADIUS * 1.4))));
  for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n; pts.push({ lat: Math.round((lat + (ring * Math.cos(a)) / 111) * 1000) / 1000, lng: Math.round((lng + (ring * Math.sin(a)) / (111 * Math.cos((lat * Math.PI) / 180))) * 1000) / 1000, r: TENUP_MAX_RADIUS }); }
  return pts;
}

/**
 * Une ligne d'import par (catégorie × nature) annoncée. La carte Ten'Up ne dit pas quelle catégorie va avec quelle nature :
 * quand il y en a plusieurs de chaque, la combinaison est déduite du libellé → avertissement, et import en brouillon à vérifier.
 * Aucune catégorie lisible = tournoi ignoré (rien n'est inventé). Le statut d'inscription reste « inconnu ».
 */
export function tenupToRows(items: TenupTournament[], errors: { line: number; message: string }[] = []): ImportRow[] {
  const rows: ImportRow[] = []; let line = 0;
  for (let t of items) {
    line++;
    // Durée : une épreuve dure au plus 31 jours dans notre base ; au-delà (championnat, circuit, tournoi permanent) on n'importe pas, sans rien inventer.
    const span = (Date.parse(`${t.end}T12:00:00Z`) - Date.parse(`${t.start}T12:00:00Z`)) / 86400000;
    if (span > 31) { errors.push({ line, message: `« ${t.name} » (${t.id}) : dure ${Math.round(span)} jours (championnat ou circuit), ignoré.` }); continue; }
    if (span < 0) t = { ...t, end: t.start };
    // Priorité à la fiche détaillée (épreuves réelles) ; sinon libellé.
    const eps: Epreuve[] = t.epreuves?.length ? t.epreuves : t.levels.flatMap(level => (t.natures.length ? t.natures : [null]).map(nature => ({ level, nature })));
    if (!eps.length) { errors.push({ line, message: `« ${t.name} » (${t.id}) : catégorie FFT introuvable, ignoré.` }); continue; }
    const fromLabel = !t.epreuves?.length; const time = timeFromLabel(t.name); const v = t.venue;
    for (const ep of eps) {
      const nat = ep.nature ?? (t.natures.length === 1 ? t.natures[0] : null); const warnings: string[] = [];
      if (fromLabel && t.levels.length > 1 && t.natures.length > 1) warnings.push('Combinaison catégorie/nature déduite du libellé : à vérifier.');
      if (!nat) warnings.push('Type d’épreuve non fourni par Ten’Up : « mixte » par défaut, à vérifier.');
      const desc = [ep.draw ? `Tableau de ${ep.draw} paires.` : '', t.description ?? ''].filter(Boolean).join('\n') || null;
      rows.push({ line, external_id: `${t.id}:${ep.level}:${nat ?? 'NA'}`, name: t.name, category: ep.level, event_type: nat ? TYPE_OF[nat] : 'mixte', age_category: null, club_name: t.club || null, city: t.city || null, postal_code: v?.postal_code ?? null,
        start_date: t.start, end_date: t.end, start_time: time, registration_deadline: null, registration_url: t.online ? t.url : null,
        registration_status: ep.open ? 'open' : 'unknown', entry_fee: ep.fee ?? null, number_of_pairs: null, description: desc ? desc.slice(0, 1000) : null, source_url: t.url, warnings,
        club_lat: v?.lat ?? null, club_lon: v?.lon ?? null, club_address: v?.address ?? null });
    }
  }
  return rows;
}
