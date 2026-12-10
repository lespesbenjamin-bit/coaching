import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/admin';
import AdminNav from '@/components/AdminNav';
import { segment, type Segment } from '@/lib/crm';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Marketing & CRM — administration', robots: { index: false, follow: false } };
const segments: [Segment, string][] = [['all','Tous les contacts'],['renewal','Crédits faibles'],['inactive','Inactifs depuis 30 jours'],['active','Actifs'],['prospect','Sans réservation connue']];
export default async function Page({searchParams}: {searchParams: Promise<{segment?: string; q?: string; niveau?: string}>}) {
  if (!(await getAdminUser())) redirect('/admin/login');
  const sp = await searchParams, svc = serviceClient();
  const [customers, balances, bookings] = await Promise.all([
    svc.from('customers').select('id,first_name,last_name,level,created_at').order('last_name').range(0,999),
    svc.from('v_credit_balance').select('customer_id,available,granted').range(0,999),
    svc.from('bookings').select('customer_id,sessions(starts_at),status').in('status',['confirmed','completed']).order('created_at',{ascending:false}).range(0,999),
  ]);
  const incomplete = [customers,balances,bookings].some(r=>r.error || (r.data?.length ?? 0)>=1000);
  const recent = new Map<string,string>();
  for (const b of bookings.data ?? []) {
    const session = b.sessions as unknown as {starts_at:string}|null;
    const date = session?.starts_at;
    if(date && (!recent.has(b.customer_id) || date > recent.get(b.customer_id)!)) recent.set(b.customer_id,date);
  }
  const balancesById = new Map((balances.data ?? []).map(b=>[b.customer_id,b]));
  const now = Date.now();
  const rows = (customers.data ?? []).map(c=>({...c, last:recent.get(c.id), balance:balancesById.get(c.id)}));
  const selected = segments.find(([k])=>k===sp.segment)?.[0] ?? 'all';
  const levels = [...new Set(rows.map(c=>c.level).filter(Boolean))].sort();
  const filtered = rows.filter(c=>(!sp.niveau || c.level===sp.niveau) && (!sp.q || (c.first_name+' '+c.last_name).toLowerCase().includes(sp.q.toLowerCase())) && segment(selected,c.last,c.balance,now));
  return <main className="main"><div className="wrap">
    <AdminNav current="marketing"/>
    <div className="coach-heading"><h1>Marketing & CRM</h1><p>Développez votre activité, fidélisez vos joueurs et pilotez vos offres.</p></div>
    <div className="coach-modules">
      {[
        ['/admin/campagnes','Campagnes commerciales','Offres, programmation et résultats'],
        ['/admin/bons-cadeaux','Cartes cadeaux','Ventes, offres et suivi des codes'],
        ['/admin/jeux-concours','Jeux concours','Opérations et tirages'],
        ['/admin/statistiques','Performances','Acquisition et conversion du site'],
      ].map(([href,title,desc])=><a key={href} href={href} className="panel"><h2>{title}</h2><p className="muted">{desc}</p></a>)}
    </div>
    <h2>Opportunités de fidélisation</h2>
    <p className="muted">Segments calculés à partir des réservations confirmées ou terminées et des crédits. Les réservations futures comptent comme activité. Aucune relance n’est envoyée automatiquement.</p>
    {incomplete ? <div className="notice warn">Données indisponibles ou volume supérieur à la limite de lecture. Les segments sont masqués pour éviter des relances erronées.</div> : <>
      <div className="coach-kpis">{segments.map(([k,label])=><a key={k} className="panel coach-kpi" href={'?segment='+k}><small>{label}</small><strong>{rows.filter(c=>segment(k,c.last,c.balance,now)).length}</strong></a>)}</div>
      <form className="row-actions" style={{marginBottom:16}}>
        <input aria-label="Recherche" name="q" placeholder="Rechercher un joueur" defaultValue={sp.q}/>
        <select aria-label="Segment" name="segment" defaultValue={selected}>{segments.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
        <select aria-label="Niveau" name="niveau" defaultValue={sp.niveau??''}><option value="">Tous niveaux</option>{levels.map(l=><option key={l}>{l}</option>)}</select>
        <button className="btn">Filtrer</button>
      </form>
      <div className="panel scroll"><table><thead><tr><th>Joueur</th><th>Niveau</th><th>Dernière réservation (séance)</th><th>Crédits disponibles</th><th>Suivi</th></tr></thead><tbody>
      {filtered.map(c=><tr key={c.id}><td>{c.first_name} {c.last_name}</td><td>{c.level??'—'}</td><td>{c.last?new Date(c.last).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}):'Aucune connue'}</td><td>{c.balance?.available??'—'}</td><td><a href={'/admin/joueurs/fiche/'+c.id}>Ouvrir la fiche</a></td></tr>)}
      {!filtered.length&&<tr><td colSpan={5}>Aucun contact pour ce segment.</td></tr>}
      </tbody></table></div>
    </>}
    <section className="panel" style={{marginTop:24}}><h2>Préparer les relances</h2><p className="muted">Utilisez les fiches pour vérifier la situation individuelle et l’autorisation de contact marketing avant de communiquer. Le consentement au suivi sportif ne vaut pas consentement commercial.</p>
    <details><summary>Renouvellement de pack</summary><p>Bonjour, il te reste peu de crédits sur ton pack de padel. Si tu souhaites continuer les séances, je peux te proposer un renouvellement adapté à ton planning. Dis-moi si cela t’intéresse !</p></details>
    <details><summary>Réactivation</summary><p>Bonjour, j’espère que tu vas bien ! Si tu as envie de reprendre le padel, je peux te proposer des créneaux adaptés à ton niveau et tes disponibilités.</p></details>
    <details><summary>Découverte</summary><p>Bonjour, si tu souhaites découvrir ou progresser au padel, je peux te proposer une séance adaptée à ton niveau. N’hésite pas à me contacter.</p></details></section>
  </div></main>;
}
