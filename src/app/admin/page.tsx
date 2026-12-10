import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/admin';
import { financeReport } from '@/lib/finance-report';
import { readBookMyCoach } from '@/lib/bookmycoach';
import { periods, summarize, euros } from '@/lib/finance';
import { dayKey, formatDay, formatTime } from '@/lib/dates';
import AdminNav from '@/components/AdminNav';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tableau de bord — administration', robots: { index: false, follow: false } };

export default async function Page() {
  if (!(await getAdminUser())) redirect('/admin/login');
  const svc = serviceClient(); const now = new Date(); const in7 = new Date(now.getTime() + 7 * 86400000).toISOString(); const iso = now.toISOString();
  const month=periods(dayKey(iso)).month;
  const [pend, week, groups, lowRows, noAtt, makeups, exp, external, finance] = await Promise.all([
    svc.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    svc.from('sessions').select('id,starts_at,ends_at,title,capacity,course_types(label,code),group_id,bookings(status,participants)', { count: 'exact' }).gte('starts_at', iso).lte('starts_at', in7).in('status', ['open']).order('starts_at').limit(1000),
    svc.from('groups').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    svc.from('v_credit_balance').select('customer_id,available,reserved').lte('available', 1).gt('granted', 0),
    svc.from('sessions').select('id,starts_at,title,course_types(label)').lt('ends_at', iso).eq('status', 'open').order('starts_at', { ascending: false }).limit(40),
    svc.from('makeup_entitlements').select('id,customers(first_name,last_name)').eq('status', 'open'),
    svc.from('player_pack_allocations').select('id,name,expires_at,customers(first_name,last_name)').eq('status', 'active').gt('expires_at', iso).lte('expires_at', new Date(now.getTime() + 30 * 86400000).toISOString()),
    readBookMyCoach(iso,in7),
    financeReport(month[0],month[1]),
  ]);
  const internal=(week.data??[]).filter((s:any)=>s.group_id||(s.bookings??[]).some((b:any)=>['confirmed','completed'].includes(b.status))).map((s:any)=>({id:s.id,startsAt:s.starts_at,endsAt:s.ends_at,title:s.title??s.course_types?.label??'Cours',kind:s.course_types?.code??'collectif',source:'Coach Padel Toulouse',href:'/admin/seances/'+s.id}));
  const upcoming=[...internal,...external.events.filter(e=>e.startsAt>=iso&&e.startsAt<=in7&&!internal.some(i=>i.startsAt===e.startsAt&&i.endsAt===e.endsAt)).map(e=>({...e,kind:/individuel/i.test(e.title)?'individuel':/duo/i.test(e.title)?'duo':/collectif/i.test(e.title)?'collectif':'cours',source:'BookMyCoach',href:'/admin/agenda'}))].sort((a,b)=>a.startsAt.localeCompare(b.startsAt));
  const schedulePartial=!!week.error||(week.count??0)>1000||external.status!=='ok';
  const actual=summarize(finance.rows.filter(r=>r.status==='acquis'&&r.activity_date<=dayKey(iso)),finance.bps);
  const reserved=summarize(finance.rows.filter(r=>r.status==='potentiel'),finance.bps);
  const coaching=summarize(finance.rows.filter(r=>r.category==='coaching'&&r.status==='acquis'&&r.activity_date<=dayKey(iso)),finance.bps);
  const tournaments=summarize(finance.rows.filter(r=>r.category==='tournoi'&&r.status==='acquis'&&r.activity_date<=dayKey(iso)),finance.bps);
  const upcomingTournaments=await svc.from('finance_entries').select('id,activity_date,label,revenue_cents,status').eq('category','tournoi').eq('status','potentiel').gte('activity_date',dayKey(iso)).lte('activity_date',dayKey(in7)).order('activity_date').limit(100);
  const monthLabel=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'Europe/Paris'}).format(now);
  // séances passées dont des réservations confirmées n'ont aucune présence saisie
  const pastIds = (noAtt.data ?? []).map((s: any) => s.id);
  const { data: open } = pastIds.length ? await svc.from('bookings').select('id,session_id,attendance_records(id)').in('session_id', pastIds).eq('status', 'confirmed') : { data: [] as any[] };
  const toMark = new Set((open ?? []).filter((b: any) => !b.attendance_records || (Array.isArray(b.attendance_records) ? !b.attendance_records.length : false)).map((b: any) => b.session_id));
  const toMarkList = (noAtt.data ?? []).filter((s: any) => toMark.has(s.id));
  const lowIds = ((lowRows.data ?? []) as any[]).map(r => r.customer_id);
  const { data: lowC } = lowIds.length ? await svc.from('customers').select('id,first_name,last_name').in('id', lowIds) : { data: [] as any[] };
  const nameOf = new Map(((lowC ?? []) as any[]).map(c => [c.id, `${c.first_name} ${c.last_name}`]));
  const Card = ({ n, label, href }: { n: number; label: string; href: string }) => <a href={href} className="panel coach-kpi"><small>{label}</small><strong>{n}</strong></a>;
  return (
    <main className="main"><div className="wrap">
      <AdminNav current="dashboard" />
      <div className="coach-heading"><h1>Tableau de bord</h1><p>Votre activité, les prochaines séances et les actions prioritaires.</p></div>
      <section className="panel" style={{marginBottom:20,padding:20}}>
        <div className="bar"><div><h2 style={{margin:0}}>Pilotage financier · {monthLabel}</h2><p className="muted">Prestations réalisées estimées · provision URSSAF {finance.bps/100} %</p></div><a className="btn ghost" href="/admin/finances">Voir les finances →</a></div>
        {finance.unavailable?<p className="notice warn">Rapport financier indisponible.</p>:<><div className="coach-kpis" style={{gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',marginBottom:0}}>
          {[['CA réalisé',euros(actual.revenue),'#d4f765','#172317'],['Net estimé',euros(actual.net),'#182620','#e0fa83'],['Redevances & frais',euros(actual.fee),'#f5f7f8','#172033'],['Réservations / potentiel',euros(reserved.revenue),'#f5f7f8','#172033']].map(([label,value,bg,color])=><div key={label} className="panel coach-kpi" style={{background:bg,color}}><small style={{color:'inherit'}}>{label}</small><strong>{value}</strong></div>)}
        </div><div style={{display:'flex',gap:20,flexWrap:'wrap',marginTop:12}}><span>Coaching : <b>{euros(coaching.revenue)}</b> CA · {euros(coaching.net)} net</span><span>Tournois : <b>{euros(tournaments.revenue)}</b> CA · {euros(tournaments.net)} net</span></div>{(finance.partial||finance.unknown.length>0||finance.conflicts.length>0)&&<p className="notice warn">Données partielles : certaines séances ne sont pas chiffrées ou synchronisées.</p>}<p className="muted" style={{marginBottom:0}}>Montants estimés, non rapprochés des encaissements. Les réservations futures ne sont pas comprises dans le réalisé.</p></>}
      </section>
      <div className="coach-kpis">
        <Card n={pend.count ?? 0} label="Demandes en attente" href="/admin/agenda" />
        <Card n={upcoming.length} label="Séances sur 7 jours" href="/admin/agenda" />
        <Card n={groups.count ?? 0} label="Groupes actifs" href="/admin/groupes" />
        <Card n={toMarkList.length} label="Présences à saisir" href="/admin/agenda" />
        <Card n={makeups.data?.length ?? 0} label="Rattrapages en attente" href="/admin/joueurs" />
      </div>
      <div className="grid2">
        <section><div className="bar"><h2 style={{ marginBottom: 10 }}>Prochains cours · 7 jours</h2><a href="/admin/agenda">Planning →</a></div>
          {schedulePartial&&<p className="notice warn">Planning partiellement synchronisé.</p>}
          {upcoming.length===0?<div className="panel empty">Aucun cours confirmé dans les 7 jours.</div>:<div className="panel" style={{padding:12}}>{upcoming.map(s=><a key={s.source+':'+s.id} href={s.href} style={{display:'flex',gap:12,alignItems:'center',padding:'12px 8px',borderBottom:'1px solid #e8edf0',textDecoration:'none',color:'inherit'}}><div style={{background:'#edf5d4',borderRadius:10,padding:10,minWidth:90,textAlign:'center'}}><small>{formatDay(s.startsAt)}</small><br/><b>{formatTime(s.startsAt)}</b></div><div style={{flex:1,minWidth:0}}><strong>{s.title}</strong><div className="muted">{s.kind==='individuel'?'Individuel':s.kind==='collectif'?'Collectif':s.kind==='duo'?'Duo':'Cours'} · {s.source} · {formatTime(s.startsAt)}–{formatTime(s.endsAt)}</div></div><span aria-hidden="true">→</span></a>)}</div>}
          <div className="bar" style={{marginTop:20}}><h2>Prochains tournois · 7 jours</h2><a href="/admin/finances?tab=tournois">Gérer →</a></div>
          {upcomingTournaments.error?<p className="notice warn">Tournois indisponibles.</p>:!(upcomingTournaments.data?.length)?<div className="panel empty">Aucun tournoi planifié.</div>:<div className="panel">{upcomingTournaments.data.map(t=><div key={t.id} style={{padding:12,borderBottom:'1px solid #e8edf0'}}><strong>{formatDay(t.activity_date+'T12:00:00Z')} · {t.label}</strong><p className="muted">Commission réservée : {euros(t.revenue_cents)}</p></div>)}</div>}
          <h2 style={{ margin: '22px 0 10px' }}>Présences à saisir</h2>
          {toMarkList.length === 0 ? <div className="panel empty">Tout est à jour.</div> : <div className="panel scroll"><table><tbody>
            {toMarkList.slice(0, 10).map((s: any) => <tr key={s.id}><td><span className="cap">{formatDay(s.starts_at)}</span> · {formatTime(s.starts_at)}</td><td>{s.title ?? s.course_types?.label}</td><td><a href={`/admin/seances/${s.id}`}>Saisir</a></td></tr>)}</tbody></table></div>}
        </section>
        <aside><h2 style={{ marginBottom: 10 }}>Crédits à surveiller</h2>
          {(lowRows.data ?? []).length === 0 ? <div className="panel empty">Aucun joueur avec 1 crédit ou moins.</div> : <div className="panel scroll"><table><tbody>
            {(lowRows.data as any[]).map(r => <tr key={r.customer_id}><td>{nameOf.get(r.customer_id)}</td><td>{r.available} dispo · {r.reserved} réservé(s)</td><td><a href={`/admin/joueurs/fiche/${r.customer_id}`}>Fiche</a></td></tr>)}</tbody></table></div>}
          <h2 style={{ margin: '22px 0 10px' }}>Packs bientôt expirés (30 j)</h2>
          {(exp.data ?? []).length === 0 ? <div className="panel empty">Aucun.</div> : <div className="panel scroll"><table><tbody>
            {(exp.data as any[]).map(a => <tr key={a.id}><td>{a.customers?.first_name} {a.customers?.last_name}</td><td>{a.name}</td><td>{new Date(a.expires_at).toLocaleDateString('fr-FR')}</td></tr>)}</tbody></table></div>}
        </aside>
      </div>
    </div></main>
  );
}
