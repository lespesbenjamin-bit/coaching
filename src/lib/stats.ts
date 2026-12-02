/** Statistiques : types, calculs et recommandations d'actions (fonctions pures, testées dans tests/stats.test.ts). */
export type Summary = { visits: number; pageviews: number; daily: { d: string; visits: number; pv: number }[]; pages: { path: string; views: number; visits: number }[];
  sources: { src: string; visits: number; voucher_visits: number; paid: number; booking_visits: number; booked: number }[]; devices: { device: string; visits: number; voucher_visits: number; paid: number }[];
  campaigns: { campaign: string; visits: number }[]; ctas: { label: string; clicks: number; visits: number }[]; scroll: { path: string; depth: string; visits: number }[] };
export type Funnels = { voucher: { steps: number[]; stopped_at: Record<string, number>; cancelled: number; rules_clicks: number; by_product: { product: string; selected: number; checkout: number; paid: number; revenue_cents: number }[]; paid_total: number; revenue_cents: number };
  booking: { steps: number[]; stopped_at: Record<string, number>; by_type: { type: string; selected: number; created: number }[]; created_total: number } };
export const VOUCHER_STEPS = ['Ont vu la page cartes cadeaux', 'Ont choisi une formule', 'Sont passés à la personnalisation', 'Sont arrivés aux coordonnées', 'Ont cliqué sur « Payer »', 'Ont payé'];
export const BOOKING_STEPS = ['Ont vu la page de réservation', 'Ont choisi un cours', 'Ont choisi un créneau', 'Ont rempli leurs informations', 'Ont confirmé la réservation'];
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
export const fmtPct = (a: number, b: number) => (b > 0 ? `${pct(a, b).toString().replace('.', ',')} %` : '—');
export const PRODUCT_LABEL: Record<string, string> = { single: '1 cours', technique: '3 cours', pack5: '5 cours' };
export const SOURCE_LABEL = (s: string) => ({ direct: 'Accès direct', instagram: 'Instagram', google: 'Google', facebook: 'Facebook', whatsapp: 'WhatsApp', bing: 'Bing', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', x: 'X / Twitter', duckduckgo: 'DuckDuckGo' } as Record<string, string>)[s] ?? s;
export const CTA_LABEL: Record<string, string> = { call: 'Appeler', whatsapp: 'WhatsApp', instagram: 'Instagram', rules: 'Règlement du jeu', to_voucher: 'Vers cartes cadeaux', to_booking: 'Vers réservation', email: 'E-mail' };

export type Insight = { level: 'alerte' | 'idee' | 'info'; title: string; detail: string; action: string };
const MIN = 30;   // en dessous, les pourcentages ne sont pas significatifs

/** Recommandations chiffrées : chaque point précise ce qui est observé et quoi tester ensuite. */
export function insights(s: Summary, f: Funnels, prev?: Summary): Insight[] {
  const out: Insight[] = []; const v = f.voucher.steps; const b = f.booking.steps;
  if (v[0] < MIN) out.push({ level: 'info', title: `Encore peu de visites sur les cartes cadeaux (${v[0]})`, detail: 'Les pourcentages ne sont pas fiables en dessous de ~30 visites.', action: 'Poussez le lien (story, bio, WhatsApp) avec un paramètre de suivi, voir l’onglet Sources, puis revenez dans quelques jours.' });
  else {
    if (pct(v[1], v[0]) < 35) out.push({ level: 'alerte', title: `Seulement ${fmtPct(v[1], v[0])} des visiteurs choisissent une formule`, detail: `${v[0]} visites, ${v[1]} formules choisies.`, action: 'Rendez les 3 formules et le tarif visibles dès le haut de la page, testez une accroche plus directe et mettez l’offre de Noël en avant.' });
    if (v[2] >= 10 && pct(v[3], v[2]) < 60) out.push({ level: 'alerte', title: `Abandon à la personnalisation (${fmtPct(v[2] - v[3], v[2])} s’arrêtent)`, detail: `${v[2]} sont arrivés au message / destinataire, ${v[3]} sont allés aux coordonnées.`, action: 'Indiquez que le message est facultatif, raccourcissez l’étape ou proposez « Continuer sans personnaliser ».' });
    if (v[3] >= 10 && pct(v[4], v[3]) < 60) out.push({ level: 'alerte', title: `Abandon aux coordonnées (${fmtPct(v[3] - v[4], v[3])} s’arrêtent)`, detail: `${v[3]} sont arrivés aux coordonnées, ${v[4]} ont cliqué sur Payer.`, action: 'Rassurez (paiement sécurisé Stripe, carte reçue par e-mail tout de suite), demandez le minimum d’informations.' });
  }
  if (v[4] >= 5 && pct(v[5], v[4]) < 70) out.push({ level: 'alerte', title: `${fmtPct(v[4] - v[5], v[4])} des clics sur « Payer » n’aboutissent pas`, detail: `${v[4]} clics, ${v[5]} paiements confirmés, ${f.voucher.cancelled} retours annulés depuis Stripe.`, action: 'Vérifiez les moyens de paiement activés dans Stripe (carte, Apple Pay, Google Pay), testez le paiement sur mobile et relancez les paniers abandonnés par e-mail si vous les connaissez.' });
  const mob = s.devices.find(d => d.device === 'mobile'), desk = s.devices.find(d => d.device === 'desktop');
  if (mob && desk && mob.voucher_visits >= MIN && desk.voucher_visits >= MIN && mob.voucher_visits > desk.voucher_visits && pct(mob.paid, mob.voucher_visits) < pct(desk.paid, desk.voucher_visits) / 2)
    out.push({ level: 'alerte', title: 'Le mobile convertit beaucoup moins que l’ordinateur', detail: `Mobile : ${fmtPct(mob.paid, mob.voucher_visits)} d’achats, ordinateur : ${fmtPct(desk.paid, desk.voucher_visits)}.`, action: 'Faites le parcours complet sur votre téléphone et corrigez ce qui gêne : boutons, clavier, paiement.' });
  const withSrc = s.sources.filter(x => x.voucher_visits >= 10).map(x => ({ ...x, r: pct(x.paid, x.voucher_visits) })).sort((a, c) => c.r - a.r);
  if (withSrc[0] && withSrc[0].paid > 0) out.push({ level: 'idee', title: `${SOURCE_LABEL(withSrc[0].src)} est votre meilleure source (${fmtPct(withSrc[0].paid, withSrc[0].voucher_visits)} d’achats)`, detail: `${withSrc[0].voucher_visits} visiteurs cartes cadeaux, ${withSrc[0].paid} achats.`, action: 'Publiez davantage sur ce canal et gardez le même type de message.' });
  const dead = s.sources.find(x => x.voucher_visits >= 20 && x.paid === 0);
  if (dead) out.push({ level: 'alerte', title: `${SOURCE_LABEL(dead.src)} : ${dead.voucher_visits} visiteurs, aucun achat`, detail: 'Le trafic arrive mais ne convertit pas.', action: 'Vérifiez que le message promet bien ce que la page propose, ou adaptez l’offre à cette audience.' });
  if (v[0] >= MIN && pct(f.voucher.rules_clicks, v[0]) >= 15) out.push({ level: 'info', title: `${fmtPct(f.voucher.rules_clicks, v[0])} des visiteurs consultent le règlement`, detail: `${f.voucher.rules_clicks} clics.`, action: 'Bon signe d’intérêt pour le jeu concours : mettez-le davantage en avant dans les visuels et les stories.' });
  const call = s.ctas.find(c => c.label === 'call'), wa = s.ctas.find(c => c.label === 'whatsapp');
  if ((call?.visits ?? 0) + (wa?.visits ?? 0) > 0) out.push({ level: 'info', title: `${(call?.visits ?? 0) + (wa?.visits ?? 0)} visite(s) ont cliqué sur Appeler ou WhatsApp`, detail: 'Ces contacts directs ne passent pas par le site : pensez à les compter vous-même.', action: 'Notez l’origine de chaque appel ou message reçu (« vu sur Instagram », etc.) pour compléter ces chiffres.' });
  if (b[0] >= MIN && pct(b[2], b[1]) < 50 && b[1] >= 10) out.push({ level: 'alerte', title: `Beaucoup quittent la réservation avant de choisir un créneau (${fmtPct(b[1] - b[2], b[1])})`, detail: `${b[1]} ont choisi un cours, ${b[2]} un créneau.`, action: 'Vérifiez qu’il y a assez de créneaux ouverts sur les prochains jours, surtout en soirée et le week-end.' });
  if (prev && prev.visits >= MIN) { const ch = Math.round(((s.visits - prev.visits) / prev.visits) * 100); if (Math.abs(ch) >= 30) out.push({ level: ch > 0 ? 'idee' : 'alerte', title: `Fréquentation ${ch > 0 ? 'en hausse' : 'en baisse'} de ${Math.abs(ch)} % par rapport à la période précédente`, detail: `${s.visits} visites contre ${prev.visits}.`, action: ch > 0 ? 'Identifiez ce qui a fonctionné (publication, source) et recommencez.' : 'Relancez une publication ou une story avec le lien du site.' }); }
  return out;
}
