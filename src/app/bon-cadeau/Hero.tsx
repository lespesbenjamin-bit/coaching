'use client';
import { useEffect, useState } from 'react';
import type { Product } from './Configurator';

const eur = (c: number) => `${(c / 100).toLocaleString('fr-FR')} €`;
const ICONS = {
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
};

/** En-tête de la page d'achat : même univers que le podium de l'accueil (photo, formules, bouton). Les pastilles pré-remplissent le configurateur. */
export default function Hero({ products, initial, media, eyebrow, contest, months }: { products: Product[]; initial: string; media: string | null; eyebrow: string | null; contest: string | null; months: number }) {
  const [sel, setSel] = useState(initial);
  useEffect(() => { const h = (e: Event) => setSel((e as CustomEvent<string>).detail); window.addEventListener('bc-product', h); return () => window.removeEventListener('bc-product', h); }, []);
  const pick = (code: string) => {
    setSel(code); window.dispatchEvent(new CustomEvent('bc-pick', { detail: code }));
    document.getElementById('configurateur')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };
  const gift = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7ZM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7Z" /></svg>;
  return (
    <section className="evs bc-top" aria-labelledby="bc-title">
      <div className={`evs-podium${media ? '' : ' evs-podium--text'}`}>
        <div className="evs-copy">
          {eyebrow && <p className="evs-edition">{gift}{eyebrow}</p>}
          <h1 id="bc-title" className="evs-title">Offrez du <em>padel.</em></h1>
          <p className="evs-desc">La carte cadeau idéale pour progresser, se perfectionner ou vivre une expérience padel sur mesure avec Benjamin Lespes.</p>
          {contest && <p className="evs-contest"><span className="evs-cbadge">Jeu concours</span><span className="evs-ctext">{contest} <a className="evs-clink" href="/reglement-jeu-concours">Règlement et participation gratuite</a></span></p>}
          <div className="evs-formulas">
            <p className="evs-flabel">Choisissez une formule</p>
            <ul className="evs-flist">
              {products.map(p => (
                <li key={p.code}><button type="button" className={`evs-f${p.code === sel ? ' is-on' : ''}`} aria-pressed={p.code === sel} onClick={() => pick(p.code)}>
                  <span className="evs-fn">{p.credits} cours</span><b className="evs-fp">{eur(p.price_cents)}</b>{p.promo && <span className="evs-ft">{p.promo}</span>}
                </button></li>))}
            </ul>
          </div>
          <a className="evs-btn" href="#configurateur">Choisir une carte cadeau
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a>
          <ul className="evs-trust">
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.mail} /></svg>Bon reçu en PDF par e-mail</li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.cal} /></svg>Valable {months} mois</li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.shield} /></svg>Paiement sécurisé par Stripe</li>
          </ul>
        </div>
        {media && (() => { const poster = /\/img\/carte-cadeau-/.test(media); return <div className={`evs-visual${poster ? ' evs-visual--poster' : ''}`}><img className="evs-img" src={media} alt="" width={poster ? 1080 : 936} height={poster ? 1350 : 910} decoding="async" fetchPriority="high" /></div>; })()}
      </div>
    </section>
  );
}
