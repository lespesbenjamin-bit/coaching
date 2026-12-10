import { euros } from '@/lib/dates';
import { insights, fmtPct, VOUCHER_STEPS, BOOKING_STEPS, PRODUCT_LABEL, SOURCE_LABEL, CTA_LABEL, type Summary, type Funnels } from '@/lib/stats';
import './stats.css';
const SITE = 'https://www.coachpadeltoulouse.fr';
export const TABS: [string, string][] = [['apercu', 'Vue d’ensemble'], ['bons', 'Cartes cadeaux'], ['resa', 'Réservations'], ['sources', 'Sources & campagnes'], ['actions', 'Actions à mener']];
export const RANGES: [string, string][] = [['7', '7 jours'], ['30', '30 jours'], ['90', '90 jours'], ['noel', 'Depuis le jeu concours']];
function Funnel({ labels, steps }: { labels: string[]; steps: number[] }) {
  const top = Math.max(steps[0], 1);
  return <div className="st-fun">{labels.map((l, i) => { const n = steps[i] ?? 0, last = i === labels.length - 1, prev = i ? steps[i - 1] : 0;
    return <div key={l}><div className="st-fun-row"><span>{l}</span><div className={`st-bar${last ? ' last' : ''}${n === 0 ? ' empty' : ''}${n / top > 0.8 ? ' full' : ''}`}><i style={{ width: `${Math.max((n / top) * 100, n ? 1.5 : 0)}%` }} /><span>{n}{i ? ` · ${fmtPct(n, steps[0])} du total` : ''}</span></div></div>
      {i > 0 && prev > 0 && <div className="st-fun-row"><span /><div className="st-drop">{prev - n > 0 ? `↳ ${prev - n} personne${prev - n > 1 ? 's' : ''} s’arrêtent ici (${fmtPct(prev - n, prev)} de l’étape précédente)` : ''}</div></div>}</div>; })}</div>;
}
function Daily({ data }: { data: Summary['daily'] }) {
  if (!data.length) return <p className="muted">Pas encore de visites sur la période.</p>;
  const max = Math.max(...data.map(d => d.visits), 1), w = 600, h = 130, bw = w / data.length;
  return <svg className="st-chart" viewBox={`0 0 ${w} ${h + 22}`} role="img" aria-label="Visites par jour">{data.map((d, i) => <g key={d.d}><rect x={i * bw + 1} y={h - (d.visits / max) * h} width={Math.max(bw - 2, 1)} height={(d.visits / max) * h} fill="#101210"><title>{d.d} : {d.visits} visites</title></rect></g>)}
    <text x="0" y={h + 16} fontSize="11" fill="#555752">{data[0].d}</text><text x={w} y={h + 16} fontSize="11" fill="#555752" textAnchor="end">{data[data.length - 1].d} · max {max}/jour</text></svg>;
}
const Kpi = ({ label, value, sub, delta }: { label: string; value: string; sub?: string; delta?: number | null }) => <div className="st-kpi"><small>{label}</small><b>{value}</b><span>{sub}{delta != null && Math.abs(delta) >= 1 ? <span className={`st-delta ${delta > 0 ? 'up' : 'down'}`}> {delta > 0 ? '▲' : '▼'} {Math.abs(Math.round(delta))} %</span> : null}</span></div>;
const dlt = (a: number, b?: number) => (b && b > 0 ? ((a - b) / b) * 100 : null);


export default function StatsView({ S, F, P, range, tab, head }: { S: Summary; F: Funnels; P?: Summary; range: string; tab: string; head: React.ReactNode }) {
  const V = F.voucher, B = F.booking; const href = (t: string, r = range) => `/admin/statistiques?tab=${t}&r=${r}`; const ins = insights(S, F, P);
  return (
    <main className="main st"><div className="wrap">{head}
      <div className="st-range">{RANGES.map(([k, l]) => <a key={k} href={href(tab, k)} className={range === k ? 'on' : ''}>{l}</a>)}</div>
      <nav className="tabs" aria-label="Statistiques">{TABS.map(([k, l]) => <a key={k} href={href(k)} className={tab === k ? 'on' : ''}>{l}{k === 'actions' && ins.filter(i => i.level === 'alerte').length ? ` (${ins.filter(i => i.level === 'alerte').length})` : ''}</a>)}</nav>

      {tab === 'apercu' && <>
        <div className="st-kpis">
          <Kpi label="Visites" value={String(S.visits)} sub="vs période précédente" delta={dlt(S.visits, P?.visits)} />
          <Kpi label="Pages vues" value={String(S.pageviews)} delta={dlt(S.pageviews, P?.pageviews)} />
          <Kpi label="Cartes cadeaux vendues" value={String(V.paid_total)} sub={euros(V.revenue_cents)} />
          <Kpi label="Visite → achat de carte" value={fmtPct(V.steps[5], V.steps[0])} sub={`${V.steps[0]} visites sur la page`} />
          <Kpi label="Réservations créées" value={String(B.created_total)} sub={`${B.steps[0]} visites sur la page`} />
        </div>
        <div className="grid2"><div className="panel"><h3>Visites par jour</h3><Daily data={S.daily} /></div>
          <div className="panel"><h3>Appareils</h3><table><tbody>{S.devices.map(d => <tr key={d.device}><td>{({ mobile: 'Mobile', desktop: 'Ordinateur', tablet: 'Tablette', other: 'Autre' } as Record<string, string>)[d.device] ?? d.device}</td><td className="n">{d.visits} ({fmtPct(d.visits, S.visits)})</td></tr>)}</tbody></table></div></div>
        <div className="grid2" style={{ marginTop: 20 }}>
          <div className="panel"><h3>Pages les plus vues</h3><table><thead><tr><th>Page</th><th className="n">Vues</th><th className="n">Visites</th></tr></thead><tbody>{S.pages.map(x => <tr key={x.path}><td>{x.path}</td><td className="n">{x.views}</td><td className="n">{x.visits}</td></tr>)}</tbody></table></div>
          <div className="panel"><h3>Clics importants</h3>{S.ctas.length ? <table><tbody>{S.ctas.map(c => <tr key={c.label}><td>{CTA_LABEL[c.label] ?? c.label}</td><td className="n">{c.clicks}</td></tr>)}</tbody></table> : <p className="muted">Aucun clic enregistré.</p>}</div></div>
        <p className="muted" style={{ marginTop: 16 }}>Mesure anonyme sans cookie. Les visiteurs avec bloqueur de publicité ou qui refusent le suivi ne sont pas comptés : les chiffres sont légèrement sous-estimés. Les ventes et réservations affichées viennent du serveur (exactes).</p>
      </>}

      {tab === 'bons' && <>
        <div className="st-kpis"><Kpi label="Cartes vendues" value={String(V.paid_total)} sub={euros(V.revenue_cents)} /><Kpi label="Visite → achat" value={fmtPct(V.steps[5], V.steps[0])} /><Kpi label="Retours annulés depuis Stripe" value={String(V.cancelled)} /><Kpi label="Clics sur le règlement" value={String(V.rules_clicks)} /></div>
        <div className="panel"><h3>Parcours d’achat d’une carte cadeau</h3><p className="muted">Nombre de visites qui atteignent chaque étape. Le détail « s’arrêtent ici » montre où vous perdez des clients.</p><Funnel labels={VOUCHER_STEPS} steps={V.steps} /></div>
        <div className="panel" style={{ marginTop: 20 }}><h3>Par formule</h3><table><thead><tr><th>Formule</th><th className="n">Choisie</th><th className="n">Clic « Payer »</th><th className="n">Achetée</th><th className="n">Chiffre d’affaires</th></tr></thead><tbody>
          {V.by_product.map(x => <tr key={x.product}><td>{PRODUCT_LABEL[x.product] ?? x.product}</td><td className="n">{x.selected}</td><td className="n">{x.checkout}</td><td className="n">{x.paid}</td><td className="n">{euros(x.revenue_cents)}</td></tr>)}</tbody></table>
          <p className="muted">« Choisie » : formule sélectionnée par le visiteur (une formule déjà présélectionnée n’est comptée que si le visiteur la change).</p></div></>}

      {tab === 'resa' && <>
        <div className="st-kpis"><Kpi label="Réservations créées" value={String(B.created_total)} /><Kpi label="Visite → réservation" value={fmtPct(B.steps[4], B.steps[0])} /></div>
        <div className="panel"><h3>Parcours de réservation</h3><Funnel labels={BOOKING_STEPS} steps={B.steps} /></div>
        <div className="panel" style={{ marginTop: 20 }}><h3>Par type de cours</h3><table><thead><tr><th>Cours</th><th className="n">Choisi</th><th className="n">Réservations créées</th></tr></thead><tbody>{B.by_type.map(x => <tr key={x.type}><td>{x.type}</td><td className="n">{x.selected}</td><td className="n">{x.created}</td></tr>)}</tbody></table></div></>}

      {tab === 'sources' && <>
        <div className="panel"><h3>D’où viennent les visiteurs, et qui achète ?</h3><table><thead><tr><th>Source</th><th className="n">Visites</th><th className="n">Vues cartes cadeaux</th><th className="n">Achats de cartes</th><th className="n">Conversion cartes</th><th className="n">Réservations</th></tr></thead><tbody>
          {S.sources.map(x => <tr key={x.src}><td>{SOURCE_LABEL(x.src)}</td><td className="n">{x.visits}</td><td className="n">{x.voucher_visits}</td><td className="n">{x.paid}</td><td className="n">{fmtPct(x.paid, x.voucher_visits)}</td><td className="n">{x.booked}</td></tr>)}</tbody></table></div>
        {S.campaigns.length > 0 && <div className="panel" style={{ marginTop: 20 }}><h3>Campagnes (paramètre utm_campaign)</h3><table><tbody>{S.campaigns.map(c => <tr key={c.campaign}><td>{c.campaign}</td><td className="n">{c.visits}</td></tr>)}</tbody></table></div>}
        <div className="st-help" style={{ marginTop: 20 }}><b>Suivre chaque publication.</b> Ajoutez ces paramètres à vos liens pour savoir précisément ce qui marche :
          <code>{SITE}/bon-cadeau?utm_source=instagram&amp;utm_medium=story&amp;utm_campaign=noel26</code>
          <code>{SITE}/bon-cadeau?utm_source=instagram&amp;utm_medium=bio&amp;utm_campaign=noel26</code>
          <code>{SITE}/bon-cadeau?utm_source=whatsapp&amp;utm_medium=message&amp;utm_campaign=noel26</code>
          <code>{SITE}/bon-cadeau?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=noel26</code>
          Changez « medium » (story, post, bio, reel…) pour comparer les formats. Sans paramètre, Instagram est tout de même reconnu dans la plupart des cas.<br />
          <b>Exclure vos visites :</b> ouvrez une fois <code>{SITE}/?notrack=1</code> sur chacun de vos appareils (et <code>?notrack=0</code> pour réactiver).</div></>}

      {tab === 'actions' && <>
        <p className="muted">Recommandations calculées sur la période choisie. Elles apparaissent quand il y a assez de visites pour être significatives.</p>
        <div className="st-ins">{ins.length ? ins.map(i => <div key={i.title} className={`st-i ${i.level}`}><h3>{i.title}</h3><p>{i.detail}</p><p className="act">À faire : {i.action}</p></div>) : <div className="panel">Rien à signaler pour l’instant.</div>}</div>
        <div className="panel" style={{ marginTop: 20 }}><h3>Routine suggérée</h3><ol><li>Chaque lundi : visites, achats, première étape où les visiteurs s’arrêtent.</li><li>Pour chaque publication, un lien avec <code>utm_source</code> et <code>utm_campaign</code>.</li><li>Un seul changement à la fois (accroche, prix affiché, visuel), puis comparer sur 7 jours.</li><li>Avant le 24 décembre : la campagne de Noël se joue sur les 10 derniers jours, regardez les sources qui convertissent.</li></ol></div></>}
    </div></main>
  );
}
