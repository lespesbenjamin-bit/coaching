import Link from 'next/link';

const SECTIONS = [
  { label: 'Vue d’ensemble', items: [['dashboard', '/admin', 'Tableau de bord', 'dashboard'], ['agenda', '/admin/agenda', 'Planning', 'calendar']] },
  { label: 'Coaching', items: [['groupes', '/admin/groupes', 'Mes groupes', 'users'], ['joueurs', '/admin/joueurs', 'Joueurs', 'user'], ['packs', '/admin/packs', 'Packs et crédits', 'pack'], ['tournois', '/admin/tournois', 'Tournois', 'trophy']] },
  { label: 'Marketing', items: [['marketing', '/admin/marketing', 'Marketing & CRM', 'megaphone'], ['campagnes', '/admin/campagnes', 'Campagnes', 'calendar'], ['bons', '/admin/bons-cadeaux', 'Cartes cadeaux', 'gift'], ['jeux', '/admin/jeux-concours', 'Jeux concours', 'trophy'], ['stats', '/admin/statistiques', 'Statistiques', 'chart']] },
  { label: 'Pilotage', items: [['finances', '/admin/finances', 'Finances & redevances', 'chart']] },
  { label: 'Administration', items: [['parametres', '/admin/parametres', 'Paramètres', 'settings']] },
];
const paths: Record<string, string> = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  calendar: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-4-4',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  pack: 'M3 7h18v14H3z M3 7l4-4h10l4 4 M3 12h18 M10 15h4',
  megaphone: 'M3 9h4l13-5v16L7 15H3z M7 15l2 6h4l-2-5',
  gift: 'M3 9h18v4H3z M5 13h14v8H5z M12 9v12 M12 9C2 9 5 1 9 4z M12 9c10 0 7-8 3-5z',
  trophy: 'M7 3h10v8a5 5 0 0 1-10 0z M7 5H3v3a4 4 0 0 0 4 4 M17 5h4v3a4 4 0 0 1-4 4 M12 16v5 M8 21h8',
  chart: 'M3 3v18h18 M8 16v-5 M13 16V7 M18 16V4',
  settings: 'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2 2 M16.4 16.4l2 2 M18.4 5.6l-2 2 M7.6 16.4l-2 2 M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10',
};
function Icon({ name }: { name: string }) { return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>; }
export default function AdminNav({ current }: { current: string }) {
  const links = (items: string[][]) => items.map(([key, href, label, icon]) => <Link key={key} href={href} aria-current={current === key ? 'page' : undefined} className={current === key ? 'active' : ''}><Icon name={icon} /><span>{label}</span></Link>);
  return <>
    <aside className="coach-sidebar"><Link href="/admin" className="coach-brand"><span className="coach-logo">CP</span><span>Coach Padel Toulouse<small>by Ben · Ace Padel Club</small></span></Link>
      <nav aria-label="Administration">{SECTIONS.map(section => <div key={section.label}><p>{section.label}</p>{links(section.items)}</div>)}</nav>
      <Link className="coach-return" href="/">Retour au site public ↗</Link>
    </aside>
    <header className="coach-mobile-head"><Link href="/admin" className="coach-brand"><span className="coach-logo">CP</span>Coach Padel Toulouse</Link><details><summary>Menu</summary><nav aria-label="Tous les modules">{SECTIONS.map(section => <div key={section.label}><p>{section.label}</p>{links(section.items)}</div>)}<Link href="/">Retour au site public</Link></nav></details></header>
    <nav className="coach-bottom" aria-label="Navigation rapide">{links([SECTIONS[0].items[0], SECTIONS[1].items[0], SECTIONS[0].items[1], SECTIONS[1].items[1], SECTIONS[3].items[0]])}</nav>
  </>;
}
