'use client';
import { useState } from 'react';
import { dayKey } from '@/lib/dates';
import type { CalEvent } from '@/components/WeekGrid';

export type CoachEvent = CalEvent & { source?: 'bookmycoach'|'history'; kind?: string; taken?: number; capacity?: number; pending?: number; category?: string };
const HOUR = 56;
const DAYS = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
const add = (day:string,n:number) => {const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const minutes = (iso:string) => {const p=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));return Number(p.find(x=>x.type==='hour')?.value)*60+Number(p.find(x=>x.type==='minute')?.value);};
const clock = (m:number) => String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const status = {open:'Disponible',pending:'À valider',full:'Complet',group:'Groupe',muted:'Indisponible'};
export default function CoachWeekGrid({weekStart,events,onEvent,onEmpty,compact=false}:{weekStart:string;events:CoachEvent[];onEvent:(e:CoachEvent)=>void;onEmpty:(date:string,time:string)=>void;compact?:boolean}) {
 const hour=compact?40:HOUR;
 const today=dayKey(new Date().toISOString());
 const days=Array.from({length:7},(_,i)=>add(weekStart,i));
 const [chosen,setChosen]=useState<string|null>(null);
 const selected=chosen&&days.includes(chosen)?chosen:days.includes(today)?today:days[0];
 const rows=events.filter(e=>days.includes(dayKey(e.startsAt))).map(e=>({e,day:dayKey(e.startsAt),start:minutes(e.startsAt),end:dayKey(e.endsAt)!==dayKey(e.startsAt)?1440:minutes(e.endsAt)}));
 const timed=rows.filter(r=>!(r.e.tone==='muted'&&r.start===0&&r.end===1440));
 const first=Math.min(7,...timed.map(r=>Math.floor(r.start/60)));
 const last=Math.max(22,...timed.map(r=>Math.ceil(r.end/60)));
 const hours=Array.from({length:last-first},(_,i)=>first+i);
 return <div className={compact?"coach-week coach-week-compact":"coach-week"}>
  <div className="coach-day-picker" aria-label="Jour affiché">{days.map((d,i)=><button type="button" key={d} aria-pressed={selected===d} onClick={()=>setChosen(d)}><span>{DAYS[i]}</span><b>{+d.slice(8)}</b></button>)}</div>
  <div className="coach-week-scroll">
   <div className="coach-week-grid">
    <div className="coach-time-header">Paris</div>
    {days.map((d,i)=><div key={d} className={'coach-day-head'+(d===today?' is-today':'')+(d===selected?' selected-day':'')}><span>{DAYS[i]}</span><b>{+d.slice(8)}</b><small>{rows.filter(r=>r.day===d&&r.e.tone!=='muted').length} créneau(x)</small>{rows.filter(r=>r.day===d&&r.e.tone==='muted'&&r.start===0&&r.end===1440).map(r=><button type="button" key={r.e.id} className="coach-all-day" onClick={()=>onEvent(r.e)}>Indisponible</button>)}</div>)}
    <div className="coach-time-axis">{hours.map(h=><div key={h} style={{height:hour}}>{clock(h*60)}</div>)}</div>
    {days.map(d=>{
      const list=timed.filter(r=>r.day===d).sort((a,b)=>a.start-b.start||a.end-b.end);
      // Group overlapping events into clusters, then assign non-overlapping lanes.
      const clusters: typeof list[]=[];let end=-1;
      for(const row of list){if(!clusters.length||row.start>=end){clusters.push([]);end=-1;}clusters[clusters.length-1].push(row);end=Math.max(end,row.end);}
      return <div key={d} className={'coach-day-col'+(d===today?' is-today':'')+(d===selected?' selected-day':'')} style={{height:hours.length*hour,backgroundSize:'100% '+hour+'px'}} onClick={ev=>{if(ev.target!==ev.currentTarget)return;const m=Math.max(first*60,Math.min(last*60-15,Math.floor(((ev.clientY-ev.currentTarget.getBoundingClientRect().top)/hour*60+first*60)/15)*15));onEmpty(d,clock(m));}}>
       {clusters.flatMap(cluster=>{const laneEnds:number[]=[];const placed=cluster.map(r=>{let lane=laneEnds.findIndex(e=>e<=r.start);if(lane<0)lane=laneEnds.length;laneEnds[lane]=r.end;return {...r,lane};});return placed.map(({e,start,end,lane})=><button type="button" key={e.id} className={'coach-event '+(compact&&e.category==='tournoi'?'tournament':e.source==='history'?'history':e.source==='bookmycoach'?'external':e.tone)+((end-start)<45?' compact':'')} style={{top:(start-first*60)/60*hour+2,height:Math.max(14,(end-start)/60*hour-4),left:`calc(${lane/laneEnds.length*100}% + 3px)`,width:`calc(${100/laneEnds.length}% - 6px)`}} onClick={()=>onEvent(e)} aria-label={clock(start)+'–'+clock(end)+' '+e.title+' '+(e.source==='history'?'Historique réalisé':e.source==='bookmycoach'?'BookMyCoach':status[e.tone])} title={clock(start)+'–'+clock(end)+' · '+e.title+' · '+(e.source==='history'?'Historique réalisé':e.source==='bookmycoach'?'BookMyCoach':status[e.tone])+(e.sub?' · '+e.sub:'')}>
        <span className="coach-event-time">{clock(start)}{!compact&&'–'+clock(end)}</span><strong>{compact?(e.category==='tournoi'?'Tournoi':e.source==='bookmycoach'?'BMC':e.tone==='group'?e.title.split(' ').slice(0,2).join(' '):e.source==='history'?'Histor.':e.title):e.title}</strong>
        <span className="coach-event-detail">{e.pending?e.pending+' à valider · ':''}{e.taken!==undefined?e.taken+'/'+e.capacity+' inscrits':e.sub||(e.source==='history'?'Historique réalisé':e.source==='bookmycoach'?'BookMyCoach':status[e.tone])}</span>
        {e.capacity&&e.taken!==undefined&&<span className="coach-event-progress"><i style={{width:Math.min(100,e.taken/e.capacity*100)+'%'}}/></span>}
       </button>);})}
      </div>;
    })}
   </div>
  </div>
 </div>;
}
