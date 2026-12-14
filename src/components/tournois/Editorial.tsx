import { CATEGORIES } from '@/lib/tournaments/categories';

/** Explication des catégories FFT, commune aux pages de l'espace. Contenu général, vérifié sur les cahiers des charges FFT 2026 et 2027. */
export function CategoriesGuide({ today }: { today: string }) {
  const live = CATEGORIES.filter(c => (!c.since || today >= c.since) && (!c.until || today <= c.until));
  return (
    <section className="tn-sec" aria-labelledby="tn-cat-t">
      <h2 id="tn-cat-t">Les catégories de <em>tournois FFT</em></h2>
      <p>Le nombre qui suit le « P » indique les points distribués au vainqueur : plus il est élevé, plus le tournoi est relevé. Catégories en vigueur : {live.map(c => c.label).join(', ')}.</p>
      <ul className="tn-links" aria-label="Catégories">{live.map(c => <li key={c.code}><span style={{ display: 'inline-block', borderLeft: `6px solid ${c.color}`, padding: '8px 14px', border: '1px solid var(--line)', borderLeftWidth: 6, borderLeftColor: c.color, fontWeight: 800 }}>{c.label}</span></li>)}</ul>
      <p style={{ marginTop: 14 }}>À partir de l’année sportive 2027, le P1500 n’existe plus : les anciens P1500 deviennent des P2000 et les anciens P2000 des P3000. Les restrictions de classement (certaines catégories sont fermées aux joueurs trop bien classés) sont fixées chaque saison par la FFT : consulte le règlement avant de t’inscrire.</p>
    </section>
  );
}
export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return <section className="tn-sec tn-faq" aria-labelledby="tn-faq-t"><h2 id="tn-faq-t">Questions <em>fréquentes</em></h2>{items.map(i => <details key={i.q}><summary>{i.q}</summary><p>{i.a}</p></details>)}</section>;
}
export const COMMON_FAQ = [
  { q: 'Comment s’inscrire à un tournoi de padel ?', a: 'Au padel, on s’inscrit toujours en paire, avec son partenaire. L’inscription se fait le plus souvent via Ten’Up (le site et l’application de la FFT) ou directement auprès du club organisateur. Le lien d’inscription officiel est indiqué sur chaque fiche quand il est connu.' },
  { q: 'Quelle catégorie choisir ?', a: 'Les catégories basses (P25, P50, P100) sont les plus accessibles pour débuter en compétition ; les P250 et au-delà s’adressent à des joueurs plus classés. Certaines catégories sont fermées aux joueurs trop bien classés : vérifie ton classement et le règlement FFT de la saison.' },
  { q: 'Les tournois affichés sont-ils tous officiels et à jour ?', a: 'Les tournois viennent des organisateurs ou de l’import de tournois homologués par la FFT. Chaque fiche indique sa source et la date de dernière actualisation. Une information absente n’est jamais supposée : en cas de doute, contacte le club avant de t’inscrire.' },
];
