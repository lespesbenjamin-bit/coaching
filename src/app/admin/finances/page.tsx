import {redirect} from 'next/navigation';
import {getAdminUser} from '@/lib/auth';
import {serviceClient} from '@/lib/supabase/admin';
import {readBookMyCoach} from '@/lib/bookmycoach';
import {dayKey,parisToUtcIso,durationMin} from '@/lib/dates';
import {periods,validDate,addDays,periodRows,summarize,euros,type FinanceEntry} from '@/lib/finance';
import AdminNav from '@/components/AdminNav';
import EntryForm,{type Candidate} from './EntryForm';
import {saveSettings} from './actions';
import './finance.css';
export const dynamic='force-dynamic';
export const metadata={title:'Finances & redevances',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{date?:string;error?:string;period?:string}>}){
 if(!await getAdminUser())redirect('/admin/login');
 const sp=await searchParams;const today=dayKey(new Date().toISOString());const anchor=sp.date&&validDate(sp.date)?sp.date:today;
 const {week,month}=periods(anchor);const from=week[0]<month[0]?week[0]:month[0],to=week[1]>month[1]?week[1]:month[1];
 const svc=serviceClient();const start=parisToUtcIso(from,'00:00'),end=parisToUtcIso(addDays(to,1),'00:00');
 const [data,settings,sessions,external]=await Promise.all([
 svc.from('finance_entries').select('*').gte('activity_date',from).lte('activity_date',to).order('activity_date').limit(1000),
 svc.from('finance_settings').select('urssaf_bps').eq('id',true).single(),
 svc.from('sessions').select('id,title,starts_at,ends_at,group_id,course_types(label),bookings(status)').gte('starts_at',start).lt('starts_at',end).eq('status','open').limit(1000),
 readBookMyCoach(start,end)]);
 const rows=(data.data??[]) as FinanceEntry[];const bps=settings.data?.urssaf_bps??2180;const unavailable=!!data.error||!!settings.error||rows.length>=1000;
 const known=new Set(rows.map(r=>r.source_ref));const candidates:Candidate[]=[...(sessions.data??[]).filter((s:any)=>s.group_id||(s.bookings??[]).some((b:any)=>['confirmed','completed'].includes(b.status))).map((s:any)=>({id:s.id,date:dayKey(s.starts_at),label:s.title??s.course_types?.label??'Cours',minutes:durationMin(s.starts_at,s.ends_at),source:'internal' as const})),...external.events.map(s=>({id:s.id,date:dayKey(s.startsAt),label:s.title,minutes:durationMin(s.startsAt,s.endsAt),source:'bookmycoach' as const}))].filter(s=>!known.has(s.id)&&s.date>=from&&s.date<=to);
 const day=[anchor,anchor] as const; const filter=sp.period==='day'?'day':sp.period==='week'?'week':'month';const journalRange=filter==='day'?day:filter==='week'?week:month;const journal=periodRows(rows,journalRange); const blocks=[['Jour',day],['Semaine',week],['Mois',month]] as const;
 return <main className="main"><div className="wrap"><AdminNav current="finances"/>
 <div className="coach-heading"><h1>Finances & redevances</h1><p>Coaching et tournois · Pilotage estimatif, distinct de la comptabilité officielle.</p></div>
 <form className="row-actions" style={{marginBottom:16}}><label>Choisir une date<input type="date" name="date" defaultValue={anchor}/></label><label>Filtre du journal<select name="period" defaultValue={filter}><option value="day">Jour</option><option value="week">Semaine</option><option value="month">Mois</option></select></label><button className="btn ghost">Afficher</button></form>
 {sp.error&&<div className="notice bad">{sp.error}</div>}
 {unavailable?<div className="notice warn">Module indisponible : vérifiez la migration 019 ou la limite de lecture. Aucun montant ne sera affiché comme zéro par défaut.</div>:<>
 <div className="panel" style={{marginBottom:18}}><form action={saveSettings} className="row-actions"><input type="hidden" name="anchor" value={anchor}/><label>Provision URSSAF (%)<input name="rate" inputMode="decimal" defaultValue={bps/100} required/></label><button className="btn ghost">Enregistrer le taux</button></form><p className="muted">Provision calculée sur le CA, avant redevances. Hypothèse modifiable, pas un taux légal confirmé. Les redevances dont le règlement est inconnu ne sont pas incluses dans le reste à régler.</p></div>
 {blocks.map(([label,range])=>{const period=periodRows(rows,range);const actual=period.filter(r=>r.status==='acquis'),potential=period.filter(r=>r.status==='potentiel');const a=summarize(actual,bps);return <section className="panel finance-block" key={label}>
 <div className="bar"><div><h2>{label}</h2><span className="muted">{range[0]} — {range[1]}</span></div><a className="btn ghost" href={'/api/admin/finances/export?date='+anchor+'&period='+ (label==='Jour'?'day':label==='Semaine'?'week':'month')}>Excel privé</a><a className="btn ghost" href={'/api/admin/finances/export?date='+anchor+'&kind=club&period='+ (label==='Jour'?'day':label==='Semaine'?'week':'month')}>Relevé club</a></div>
 <div className="coach-kpis">{[['CA acquis',euros(a.revenue)],['Redevance / frais',euros(a.fee)],['Provision URSSAF',euros(a.provision)],['Disponible net estimé',euros(a.net)],['Marge nette',a.margin===null?'—':a.margin.toFixed(1)+' %'],['Net horaire',a.hourly===null?'—':euros(a.hourly)+'/h'],['Heures', (a.minutes/60).toFixed(1)+' h'],['Redevance club à régler',euros(summarize(actual.filter(r=>r.category==='coaching'),bps).unpaid)]].map(([k,v])=><div className="panel coach-kpi" key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
 <div className="scroll"><table><thead><tr><th>Activité</th><th>Statut</th><th>CA</th><th>Redevance / frais</th><th>Provision</th><th>Net estimé</th></tr></thead><tbody>
 {(['coaching','tournoi','total'] as const).flatMap(cat=>[['Acquis',actual],['Potentiel',potential],['Projeté',[...actual,...potential]]].map(([status,list])=>{const r=summarize((list as FinanceEntry[]).filter(x=>cat==='total'||x.category===cat),bps);return <tr key={cat+status}><td>{cat==='total'?'Total':cat==='coaching'?'Coaching':'Tournois'}</td><td>{String(status)}</td><td>{euros(r.revenue)}</td><td>{euros(r.fee)}</td><td>{euros(r.provision)}</td><td><b>{euros(r.net)}</b></td></tr>}))}
 </tbody></table></div></section>})}
 <section className="panel finance-block"><h2>Nouvelle ligne</h2><p className="muted">Pour un pack déjà encaissé, saisissez son paiement une seule fois ; les séances associées portent uniquement durée et redevance. Pour les tournois, saisissez votre commission, pas les inscriptions totales.</p><EntryForm anchor={anchor}/></section>
 <section className="panel finance-block"><h2>Séances à renseigner ({candidates.filter(c=>c.date>=journalRange[0]&&c.date<=journalRange[1]).length})</h2><p className="muted">Import en lecture seule : aucune séance n'est comptabilisée avant validation. Les montants ne sont pas fournis par iCal. {external.status!=='ok'?'Flux BookMyCoach non complet ou indisponible.':''} {sessions.error?'Séances internes indisponibles.':''}</p>
 {candidates.filter(c=>c.date>=journalRange[0]&&c.date<=journalRange[1]).map(c=><details key={c.id}><summary>{c.date} · {c.label} · {c.minutes} min · {c.source==='bookmycoach'?'BookMyCoach':'Interne'}</summary><EntryForm anchor={anchor} candidate={c}/></details>)}</section>
 <section className="panel finance-block"><h2>Journal des opérations</h2>{journal.length===0&&<p className="muted">Aucune opération enregistrée.</p>}{journal.map(r=><details key={r.id}><summary>{r.activity_date} · {r.label} · {euros(r.revenue_cents)} · {r.status} · Redevance {euros(r.fee_cents)}</summary><EntryForm anchor={anchor} entry={r}/></details>)}</section>
 </>}
 </div></main>;
}
