import {redirect} from 'next/navigation';
import {getAdminUser} from '@/lib/auth';
import {financeReport} from '@/lib/finance-report';
import {dayKey,formatTime} from '@/lib/dates';
import {periods,validDate,addDays,periodRows,summarize,euros,type FinanceEntry} from '@/lib/finance';
import AdminNav from '@/components/AdminNav';
import EntryForm from './EntryForm';
import TournamentForm from './TournamentForm';
import {saveSettings} from './actions';
import Dashboard from './Dashboard';
import './finance.css';
export const dynamic='force-dynamic';
export const metadata={title:'Finances & redevances',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{date?:string;error?:string;period?:string;tab?:string}>}){
 if(!await getAdminUser())redirect('/admin/login');
 const sp=await searchParams;const today=dayKey(new Date().toISOString());const anchor=sp.date&&validDate(sp.date)?sp.date:today;
 const {week,month}=periods(anchor);
 const filter=sp.period==='day'?'day':sp.period==='week'?'week':'month';
 const tab=['performance','redevances','journal','tournois','parametres'].includes(sp.tab??'')?sp.tab!:'overview';
 const journalRange=filter==='day'?[anchor,anchor] as const:filter==='week'?week:month;
 const prevAnchor=addDays(journalRange[0],-1);
 const prev=filter==='day'?[prevAnchor,prevAnchor] as const:filter==='week'?periods(prevAnchor).week:periods(prevAnchor).month;
 const from=prev[0]<month[0]?prev[0]:month[0],to=journalRange[1]>month[1]?journalRange[1]:month[1];
 const {rows,bps,unavailable,partial,unknown,conflicts}=await financeReport(periods(from).month[0],periods(to).month[1]);
 const pending=periodRows(rows,journalRange).filter(r=>r.status==='potentiel');
 const exceptions=[...unknown,...conflicts].filter(c=>dayKey(c.startsAt)>=journalRange[0]&&dayKey(c.startsAt)<=journalRange[1]);
 const journal=periodRows(rows,journalRange);const actual=journal.filter(r=>r.status==='acquis');const fees=actual.filter(r=>r.category==='coaching');const href=(t:string,p=filter,d=anchor)=>'?date='+d+'&period='+p+'&tab='+t;
 const dateLabel=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
 const next=addDays(journalRange[1],1);
 return <main className="main"><div className="wrap"><AdminNav current="finances"/>
 <div className="fin-header"><div><p className="fin-eyebrow">PILOTAGE · COACH PADEL TOULOUSE</p><h1>Pilotage d'activité</h1><p className="muted">Coaching et tournois · données acquises, net estimé.</p></div><a className="btn" href={href('journal')}>+ Nouvelle opération</a></div>
 <div className="fin-toolbar"><div className="fin-segment">{(['day','week','month'] as const).map((p,i)=><a aria-current={filter===p?'page':undefined} className={filter===p?'active':''} key={p} href={href(tab,p)}>{['Jour','Semaine','Mois'][i]}</a>)}</div><div className="fin-date"><a aria-label="Période précédente" href={href(tab,filter,prevAnchor)}>‹</a><strong>{dateLabel(journalRange[0])}{filter!=='day'?' – '+dateLabel(journalRange[1]):''}</strong><a aria-label="Période suivante" href={href(tab,filter,next)}>›</a></div><form><input type="hidden" name="period" value={filter}/><input type="hidden" name="tab" value={tab}/><input aria-label="Choisir une date" type="date" name="date" defaultValue={anchor}/><button className="btn ghost">Afficher</button></form></div>
 <nav className="fin-tabs">{[['overview',"Vue d’ensemble"],['performance','Performance'],['redevances','Redevances'],['journal','Journal'],['tournois','Tournois'],['parametres','Paramètres']].map(([t,l])=><a key={t} aria-current={tab===t?'page':undefined} className={tab===t?'active':''} href={href(t)}>{l}</a>)}</nav>
 {sp.error&&<div className="notice bad">{sp.error}</div>}
 {unavailable?<div className="notice warn">Module indisponible : vérifiez la migration 019 ou la limite de lecture. Aucun montant ne sera affiché comme zéro par défaut.</div>:<>
 <div className="fin-export"><span className="muted">Provision URSSAF : {bps/100} % · Prestations réalisées estimées</span><a className="btn ghost" href={'/api/admin/finances/export?date='+anchor+'&period='+filter}>Excel privé</a><a className="btn ghost" href={'/api/admin/finances/export?date='+anchor+'&period='+filter+'&kind=club'}>Relevé club</a></div>
 {partial&&<div className="notice warn">Synchronisation agenda incomplète : les montants peuvent être partiels.</div>}
 {exceptions.length>0&&<div className="notice warn">{exceptions.length} séance(s) non chiffrée(s) : type, joueurs manquants ou doublon possible. Voir Journal.</div>}
 {tab==='overview'&&pending.length>0&&<section className="panel finance-block"><h2>Réservations futures · {pending.length} opération(s)</h2><strong>{euros(summarize(pending,bps).revenue)}</strong><p className="muted">CA estimé réservé, exclu des graphiques du réalisé.</p></section>}
 {tab==='overview'&&<section className="fin-grid" style={{marginBottom:16}}>{(['coaching','tournoi'] as const).map(cat=>{const a=summarize(actual.filter(r=>r.category===cat),bps);const f=summarize(pending.filter(r=>r.category===cat),bps);return <div className="panel fin-card" key={cat}><h2>{cat==='coaching'?'Coaching':'Tournois'}</h2><div className="fin-stat">{euros(a.revenue)}</div><p>Net estimé : <b>{euros(a.net)}</b> · Potentiel : {euros(f.revenue)}</p></div>})}</section>}
 {tab==='tournois'&&<><section className="panel finance-block"><h2>Organiser un tournoi</h2><p className="muted">Le tournoi alimente le planning et le CA de commission. Renseigner les inscriptions réelles ; passer en réalisé après l'épreuve.</p><TournamentForm anchor={anchor}/></section><section className="panel finance-block"><h2>Tournois de la période</h2>{journal.filter(r=>r.category==='tournoi').length===0&&<p>Aucun tournoi enregistré.</p>}{journal.filter(r=>r.category==='tournoi').map(r=><details key={r.id}><summary>{r.activity_date} · {r.label} · {euros(r.revenue_cents)} · {r.status}</summary><EntryForm anchor={anchor} entry={r}/></details>)}</section></>}
 {(tab==='overview'||tab==='performance')&&<Dashboard rows={actual} previous={periodRows(rows,prev).filter(r=>r.status==='acquis')} monthly={periodRows(rows,month).filter(r=>r.status==='acquis')} bps={bps} range={journalRange} tab={tab} comparison={dateLabel(prev[0])+' – '+dateLabel(prev[1])}/>}
 {tab==='parametres'&&<section className="panel finance-block"><h2>Paramètres financiers</h2><form action={saveSettings} className="row-actions"><input type="hidden" name="anchor" value={anchor}/><label>Provision URSSAF (%)<input name="rate" inputMode="decimal" defaultValue={bps/100} required/></label><button className="btn ghost">Enregistrer le taux</button></form><p className="muted">Provision calculée sur le CA avant redevances. Hypothèse modifiable, pas un taux légal confirmé.</p></section>}
 {tab==='redevances'&&<section className="panel finance-block"><h2>Redevances club</h2><div className="fin-kpis">{[['Total',fees],['Réglées',fees.filter(r=>r.fee_paid===true)],['À régler',fees.filter(r=>r.fee_paid===false)],['Non renseignées',fees.filter(r=>r.fee_paid===null)]].map(([l,list])=><div className="fin-kpi" key={String(l)}><small>{String(l)}</small><strong>{euros(summarize(list as FinanceEntry[],bps).fee)}</strong></div>)}</div><p className="muted">Les règlements inconnus ne sont pas inclus dans le reste à régler.</p>{fees.filter(r=>r.fee_cents>0).map(r=><details key={r.id}><summary>{r.activity_date} · {r.label} · {euros(r.fee_cents)} · {r.fee_paid===null?'Inconnu':r.fee_paid?'Réglée':'À régler'}</summary>{r.id.startsWith("agenda:")?<p className="muted">Calcul automatique · {r.source} · modifier dans l’agenda.</p>:<EntryForm anchor={anchor} entry={r}/>}</details>)}</section>}
 {tab==='journal'&&<>
 <section className="panel finance-block"><h2>Nouvelle ligne</h2><p className="muted">Les séances de packs figurent déjà dans le CA estimé par prestation ; ne saisissez pas le paiement du pack une seconde fois. Pour les tournois, saisissez votre commission, pas les inscriptions totales.</p><EntryForm anchor={anchor}/></section>
 <section className="panel finance-block"><h2>Synchronisation des agendas</h2><p className="muted">Les séances confirmées sont intégrées automatiquement. Les annulations retirent les lignes automatiques. Les tarifs sont des estimations par prestation, non des encaissements.</p>{exceptions.map(c=><p key={c.id}>{dayKey(c.startsAt)} · {formatTime(c.startsAt)} · {c.title} · montant non déterminé ou doublon possible</p>)}</section>
 <section className="panel finance-block"><h2>Journal des opérations</h2>{journal.length===0&&<p className="muted">Aucune opération enregistrée.</p>}{journal.map(r=><details key={r.id}><summary>{r.activity_date} · {r.label} · {euros(r.revenue_cents)} · {r.status} · Redevance {euros(r.fee_cents)}</summary>{r.id.startsWith("agenda:")?<p className="muted">Calcul automatique · {r.source} · modifier dans l’agenda.</p>:<EntryForm anchor={anchor} entry={r}/>}</details>)}</section>
 </>}
 </>}
 </div></main>;
}
