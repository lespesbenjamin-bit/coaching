'use client';
import { usePathname } from 'next/navigation';

export default function ElitePublicHeader() {
  const pathname = usePathname() ?? '';
  const publicPage = /^\/(reservation|bon-cadeau|tournois-padel(?:-toulouse|-occitanie)?|reglement-jeu-concours)(\/|$)/.test(pathname);
  if (!publicPage) return <header className="topbar"><a href="/" className="brand">Benjamin Lespes<small>COACH PADEL TOULOUSE</small></a><nav><a href="/">Retour au site</a></nav></header>;
  return <header className="elite-public-header">
    <a className="elite-brand" href="/"><span aria-hidden="true">BL</span><div>Benjamin Lespes<small>COACH PADEL TOULOUSE</small></div></a>
    <nav className="elite-public-links" aria-label="Navigation principale">
      <details><summary>Coaching</summary><div><a href="/#individuel">Cours individuels &amp; tarifs</a><a href="/planning-collectifs.html">Cours collectifs</a><a href="/bon-cadeau">Bons cadeaux</a></div></details>
      <details><summary>Planning</summary><div><a href="https://www.bookmycoach.pro/c/benjamin-lespes">Disponibilités</a><a href="/planning-collectifs.html">Cours collectifs</a><a href="/planning.html">Stages</a></div></details>
      <a href="/tournois-padel">Tournois</a><a href="/performance.html">Performance</a><a href="/#apropos">Le coach</a>
    </nav>
    <a className="elite-profile" href="/mon-espace">Mon espace</a><a className="elite-reserve" href="https://www.bookmycoach.pro/c/benjamin-lespes">Réserver</a>
    <details className="elite-mobile-menu"><summary>Menu</summary><nav aria-label="Menu mobile"><a href="/#individuel">Cours individuels &amp; tarifs</a><a href="/planning-collectifs.html">Cours collectifs</a><a href="/planning-collectifs.html">Planning</a><a href="/planning.html">Stages</a><a href="/tournois-padel">Tournois</a><a href="/performance.html">Performance</a><a href="/bon-cadeau">Bons cadeaux</a><a href="/#apropos">Le coach</a><a href="/mon-espace">Mon espace</a></nav></details>
  </header>;
}
