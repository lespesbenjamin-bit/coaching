/** Bloc de conversion discret vers les prestations de coaching (aucune fenêtre intrusive). `hint` adapte la phrase à la catégorie consultée. */
export default function CoachingCta({ category }: { category?: string | null }) {
  const first250 = category === 'P250';
  return (
    <aside className="tn-cta" aria-label="Coaching padel">
      <p className="t">{first250 ? <>Ton premier P250 ? <em>Travaille les situations de match</em> avant la compétition.</> : <>Prépare ton prochain tournoi <em>avec un coach.</em></>}</p>
      <p className="s">Benjamin Lespes, coach de padel à Toulouse et Colomiers (Ace Padel Club) : chaque séance intègre des situations de match, comme en tournoi.</p>
      <div className="l"><a className="tn-btn" href="/#individuel">Cours individuels</a><a className="tn-btn ghost" href="/#collectifs">Cours collectifs</a><a className="tn-btn ghost" href="/#contact">Stages et contact</a></div>
    </aside>
  );
}
