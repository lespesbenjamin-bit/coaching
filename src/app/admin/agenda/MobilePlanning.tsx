'use client';
import { useState } from 'react';
import { dayKey, formatDay, formatTime, euros, durationMin } from '@/lib/dates';
import CoachWeekGrid, { type CoachEvent } from './CoachWeekGrid';
import type { CalendarSync } from '@/lib/bookmycoach';

export type MobileEvent = CoachEvent & { revenue?: number; booked?: boolean; category?: string; past?: boolean };
const WD = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
export const addPlanningDays = (d:string,n:number) => {const date=new Date(d+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+n);return date.toISOString().slice(0,10)};
const monthLabel=(d:string)=>new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const shortDate=(d:string)=>new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const cls=(e:MobileEvent)=>e.category==='tournoi'?'tournament':e.source==='history'?'history':e.source==='bookmycoach'?'external':e.tone;
const label=(e:MobileEvent)=>e.category==='tournoi'?'Tournoi':e.source==='history'?'Historique':e.source==='bookmycoach'?'BookMyCoach':e.tone==='muted'?'Indisponible':e.kind==='collectif'||e.tone==='group'?'Collectif':e.kind==='duo'?'Duo':e.kind==='individuel'?'Individuel':'Créneau';
const status=(e:MobileEvent)=>e.tone==='muted'?'Indisponible':e.pending?'À valider':e.past&&e.booked?'Passé':e.booked?'Confirmé':e.tone==='open'?'Disponible':undefined;

export default function MobilePlanning({anchor,weekStart,view,setView,setAnchor,events,ready,err,sync,syncCount,refresh,onEvent,onEmpty}:{anchor:string;weekStart:string;view:'week'|'month';setView:(v:'week'|'month')=>void;setAnchor:(d:string)=>void;events:MobileEvent[];ready:boolean;err:string;sync:CalendarSync['status'];syncCount:number;refresh:()=>void;onEvent:(e:CoachEvent)=>void;onEmpty:(date:string,time:string)=>void}){
 const [mode,setMode]=useState<'day'|'week'|'month'>('week');
 const [layout,setLayout]=useState<'list'|'grid'>('list');
 const today=dayKey(new Date().toISOString());
 const activeMode=view==='month'?'month':mode==='day'?'day':'week';
 const days=Array.from({length:7},(_,i)=>addPlanningDays(weekStart,i));
 const monthFirst=anchor.slice(0,7)+'-01';
 const monthOffset=(new Date(monthFirst+'T12:00:00Z').getUTCDay()+6)%7;
 const monthDays=Array.from({length:42},(_,i)=>addPlanningDays(monthFirst,i-monthOffset));
 const eventsOn=(d:string)=>events.filter(e=>dayKey(e.startsAt)===d).sort((a,b)=>a.startsAt.localeCompare(b.startsAt)||a.id.localeCompare(b.id));
 const periodDays=activeMode==='day'?[anchor]:days;
 const selectedEvents=periodDays.flatMap(eventsOn);
 const booked=selectedEvents.filter(e=>e.booked&&e.tone!=='muted');
 const valued=booked.filter(e=>e.revenue!==undefined);
 const mins=booked.reduce((n,e)=>n+durationMin(e.startsAt,e.endsAt),0);
 const revenue=valued.reduce((n,e)=>n+(e.revenue??0),0);
 const choose=(v:'day'|'week'|'month')=>{setMode(v);setView(v==='month'?'month':'week')};
 const shift=(n:number)=>setAnchor(activeMode==='month'?addPlanningDays(monthFirst,n>0?32:-1).slice(0,7)+'-01':addPlanningDays(anchor,n*(activeMode==='day'?1:7)));
 return <section className="mobile-planning" aria-label="Planning mobile">
   <div className="mp-title"><div><span className="mp-eyebrow">COACH PADEL TOULOUSE</span><h1>Mon planning</h1></div><button className="mp-create" onClick={()=>onEmpty(anchor,'09:00')} aria-label="Créer un créneau ou une indisponibilité">＋</button></div>
   <div className="mp-segments" aria-label="Période">{([['day','Jour'],['week','Semaine'],['month','Mois']] as const).map(([v,t])=><button key={v} aria-pressed={activeMode===v} onClick={()=>choose(v)}>{t}</button>)}</div>
   <div className="mp-period"><button aria-label="Période précédente" onClick={()=>shift(-1)}>‹</button><strong>{activeMode==='month'?monthLabel(anchor):activeMode==='day'?formatDay(anchor+'T12:00:00Z'):shortDate(days[0])+' – '+shortDate(days[6])}</strong><button aria-label="Période suivante" onClick={()=>shift(1)}>›</button><button className="mp-today" onClick={()=>setAnchor(today)}>Aujourd’hui</button></div>
   {activeMode!=='month'&&<div className="mp-week-strip">{days.map((d,i)=>{const list=ready?eventsOn(d):[];return <button key={d} aria-label={formatDay(d+'T12:00:00Z')+(ready?', '+list.length+' événements':'')} aria-pressed={d===anchor} onClick={()=>{setAnchor(d);choose('day')}}><span>{WD[i]}</span><b>{+d.slice(8)}</b><span className="mp-dots">{Array.from(new Set(list.map(cls))).slice(0,3).map(c=><i key={c} className={c}/>)}</span></button>})}</div>}
   {ready&&activeMode!=='month'&&<div className="mp-kpis"><div><small>Activités réservées</small><b>{booked.length}</b></div><div><small>Heures réservées</small><b>{Math.floor(mins/60)}h{mins%60?String(mins%60).padStart(2,'0'):''}</b></div><div><small>CA identifié</small><b>{valued.length?euros(revenue):booked.length?'—':'0 €'}</b>{(valued.length<booked.length||sync==='partial'||sync==='error')&&<small>Partiel</small>}</div></div>}
   {ready&&activeMode!=='month'&&booked.length>0&&<p className="mp-footnote">Prestations estimées · hors encaissements · chevauchements à vérifier.</p>}
   {activeMode==='week'&&<div className="mp-layout"><div className="mp-segments"><button aria-pressed={layout==='list'} onClick={()=>setLayout('list')}>Agenda</button><button aria-pressed={layout==='grid'} onClick={()=>setLayout('grid')}>Grille 7 jours</button></div></div>}
   {ready&&(sync==='partial'||sync==='error')&&<p className="mp-footnote" role="status">Synchronisation incomplète : ne pas considérer les horaires comme libres.</p>}
   {err?<div className="notice bad">{err} <button onClick={refresh}>Réessayer</button></div>:!ready?<div className="mp-empty" role="status">Chargement du planning…</div>:activeMode==='month'?<div className="mp-month">{WD.map(d=><span key={d}>{d}</span>)}{monthDays.map(d=>{const list=eventsOn(d);return <button key={d} className={d.slice(0,7)!==anchor.slice(0,7)?'outside':''} aria-current={d===today?'date':undefined} aria-label={formatDay(d+'T12:00:00Z')+', '+list.length+' événements'} onClick={()=>{setAnchor(d);choose('day')}}><b>{+d.slice(8)}</b><span className="mp-dots">{Array.from(new Set(list.map(cls))).slice(0,3).map(c=><i className={c} key={c}/>)}</span><small>{list.length||' '}</small></button>})}</div>:activeMode==='week'&&layout==='grid'?<CoachWeekGrid compact weekStart={weekStart} events={events} onEvent={onEvent} onEmpty={onEmpty}/>:<div className="mp-events">{periodDays.map(d=>{const list=eventsOn(d);return <section className="mp-day" key={d}><div className="mp-day-head"><strong>{formatDay(d+'T12:00:00Z')}</strong><span>{list.length} événement{list.length!==1?'s':''}</span></div>{list.length===0?<button className="mp-empty mp-empty-add" onClick={()=>onEmpty(d,'09:00')}>Aucune activité <span>＋ Ajouter</span></button>:list.map(e=><button key={e.id} className={'mp-event '+cls(e)} onClick={()=>onEvent(e)}><div className="mp-time"><b>{formatTime(e.startsAt)}</b><span>{formatTime(e.endsAt)}</span></div><div className="mp-card"><div className="mp-card-top"><span>{label(e)}</span>{status(e)&&<small>{status(e)}</small>}</div><strong>{e.title}</strong><div className="mp-card-bottom"><span>{e.sub||''}</span>{e.revenue!==undefined&&<b>{euros(e.revenue)}</b>}<span aria-hidden="true">›</span></div></div></button>)}</section>})}</div>}
   <div className={'mp-sync '+(sync==='ok'?'ok':'')}><span>{!ready?'Synchronisation…':sync==='ok'?'BookMyCoach · '+syncCount+' cours synchronisés':sync==='partial'?'BookMyCoach · synchronisation partielle':sync==='error'?'BookMyCoach indisponible · horaires non vérifiés':'BookMyCoach non configuré'}</span><button aria-label="Actualiser le planning" onClick={refresh}>↻</button></div>
 </section>
}
