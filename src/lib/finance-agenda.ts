import {dayKey,durationMin,formatTime,parisToUtcIso} from './dates';
import {estimateFee,type FinanceEntry} from './finance';
export type AgendaCourse={id:string;startsAt:string;endsAt:string;title:string;source:'internal'|'bookmycoach';kind?:string;players?:number};
export function calendarEntry(c:AgendaCourse,now:string):FinanceEntry|null{
 const minutes=durationMin(c.startsAt,c.endsAt),date=dayKey(c.startsAt),time=formatTime(c.startsAt);
 const title=c.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const kind=c.kind??(/\b(individuel|indiv|private|individual)\b/.test(title)?'individuel':/\bduo\b/.test(title)?'duo':/\b(collectif|collective|academie|groupe)\b/.test(title)?'collectif':undefined);
 const count=title.match(/\b(\d{1,2})\s*(?:joueurs?|participants?|pers(?:onnes)?\.?|players?)\b/);
 const players=c.players??(count?Number(count[1]):kind==='individuel'?1:kind==='duo'?2:undefined);
 if(!kind||!players||players>30||minutes<=0)return null;
 const revenue=kind==='individuel'?Math.round(4500*minutes/60*players):kind==='duo'?Math.round(3000*minutes/60*players):kind==='collectif'?2500*players:null;
 if(revenue===null)return null;
 const hp=c.startsAt<parisToUtcIso(date,'21:00')&&c.endsAt>parisToUtcIso(date,'18:00');
 const fee=estimateFee(kind==='individuel'?'individual':hp?'hp':'hc',minutes,players,0);
 return {id:'agenda:'+c.id,activity_date:date,label:(kind==='individuel'?'Individuel':kind==='duo'?'Duo':'Collectif')+' · '+time+' · '+players+' joueur(s)',category:'coaching',status:c.endsAt<=now?'acquis':'potentiel',source:c.source,source_ref:c.id,minutes,revenue_cents:revenue,fee_cents:fee,fee_paid:null,note:'Calcul automatique par séance. CA de prestation estimé, pas un encaissement bancaire.'};
}
export function combineAgenda(saved:FinanceEntry[],courses:AgendaCourse[],now:string){
 const unknown:AgendaCourse[]=[],auto:FinanceEntry[]=[],conflicts:AgendaCourse[]=[];
 const known=new Set(saved.map(r=>r.source_ref).filter(Boolean));
 const historicalMonths=new Set(saved.filter(r=>r.source==='manual'&&r.note.startsWith('Historique REDEVANCE')).map(r=>r.activity_date.slice(0,7)));
 const seen=new Set<string>();
 for(const c of courses){
  if(seen.has(c.id)||known.has(c.id)||historicalMonths.has(dayKey(c.startsAt).slice(0,7)))continue;
  seen.add(c.id);
  if(saved.some(r=>r.source==='manual'&&r.category==='coaching'&&r.activity_date===dayKey(c.startsAt)&&r.label.includes(formatTime(c.startsAt)))||c.source==='bookmycoach'&&courses.some(o=>o.source==='internal'&&o.startsAt===c.startsAt&&o.endsAt===c.endsAt)){conflicts.push(c);continue;}
  const entry=calendarEntry(c,now);if(entry)auto.push(entry);else unknown.push(c);
 }
 return {rows:[...saved,...auto],unknown,conflicts};
}
