import ICAL from 'ical.js';
import { parisToUtcIso } from './dates';
import { createHash } from 'node:crypto';
export type ExternalCourse = {id:string;startsAt:string;endsAt:string;title:string};
export type CalendarSync = {status:'unconfigured'|'ok'|'error'|'partial';events:ExternalCourse[];updatedAt?:string};
const pad=(n:number)=>String(n).padStart(2,'0');
function iso(t:ICAL.Time, prop?:ICAL.Property|null) {
  const tz=prop?.getParameter('tzid');
  if(t.zone.tzid==='UTC') return t.toJSDate().toISOString();
  if(tz && tz!=='Europe/Paris' && t.zone.tzid==='floating') throw new Error('Unsupported timezone');
  if(t.zone.tzid==='floating'||tz==='Europe/Paris'||t.isDate) return parisToUtcIso(t.year+'-'+pad(t.month)+'-'+pad(t.day),pad(t.hour)+':'+pad(t.minute));
  return t.toJSDate().toISOString();
}
export function parseCalendar(raw:string,from:string,to:string):CalendarSync {
 const calendar=new ICAL.Component(ICAL.parse(raw));
 if(calendar.name!=='vcalendar') throw new Error('Invalid calendar');
 for(const z of calendar.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(new ICAL.Timezone({component:z}));
 const map=new Map<string,ExternalCourse>(); let partial=false;
 // Select the newest revision independent of VEVENT order. On equal revision, prefer cancellation.
 const versions=new Map<string,{c:ICAL.Component; sequence:number; stamp:number; cancelled:boolean}>();
 for(const c of calendar.getAllSubcomponents('vevent')) {
   try {
    const uid=String(c.getFirstPropertyValue('uid')??'');
    if(!uid){partial=true;continue;}
    if(c.hasProperty('rrule')||c.hasProperty('rdate')||c.hasProperty('recurrence-id')){partial=true;continue;}
    const id='bmc:'+createHash('sha256').update(uid).digest('hex');
    const sequence=Number(c.getFirstPropertyValue('sequence')??0);
    const rawStamp=c.getFirstPropertyValue('last-modified')??c.getFirstPropertyValue('dtstamp');
    const stamp=rawStamp instanceof ICAL.Time?rawStamp.toJSDate().getTime():0;
    if(!Number.isSafeInteger(sequence)||sequence<0||!Number.isFinite(stamp)){partial=true;continue;}
    const cancelled=String(c.getFirstPropertyValue('status')).toUpperCase()==='CANCELLED';
    const old=versions.get(id);
    if(!old||sequence>old.sequence||sequence===old.sequence&&(stamp>old.stamp||stamp===old.stamp&&cancelled&&!old.cancelled)) versions.set(id,{c,sequence,stamp,cancelled});
    else if(sequence===old.sequence&&stamp===old.stamp&&!cancelled&&!old.cancelled&&c.toString()!==old.c.toString()) partial=true;
   }catch{partial=true;}
 }
 for(const [id,{c,cancelled}] of versions) {
   try {
    if(cancelled)continue;
    if(String(c.getFirstPropertyValue('status')).toUpperCase()==='TENTATIVE'){partial=true;continue;}
    const e=new ICAL.Event(c);
    if(!e.startDate||!e.endDate||e.startDate.isDate||e.endDate.isDate){partial=true;continue;}
    const startsAt=iso(e.startDate,c.getFirstProperty('dtstart')),endsAt=iso(e.endDate,c.getFirstProperty('dtend')??c.getFirstProperty('dtstart'));
    if(endsAt<=startsAt){partial=true;continue;}
    if(startsAt<to&&endsAt>from) map.set(id,{id,startsAt,endsAt,title:(e.summary||'Cours BookMyCoach').slice(0,160)});
   }catch{partial=true;}
 }
 return {status:partial?'partial':'ok',events:[...map.values()],updatedAt:new Date().toISOString()};
}
export async function readBookMyCoach(from:string,to:string):Promise<CalendarSync>{
 const secret=process.env.BOOKMYCOACH_CALENDAR_URL?.trim();
 if(!secret)return {status:'unconfigured',events:[]};
 try {
  const u=new URL(secret);
  if(u.protocol!=='https:'||u.hostname!=='www.bookmycoach.pro'||u.port||u.username||u.password||!/^\/api\/public\/coach-calendar\/[a-f0-9-]+$/i.test(u.pathname)||u.search||u.hash) throw new Error('Invalid URL');
  const response=await fetch(u,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('Feed unavailable');
  const reader=response.body?.getReader();if(!reader)throw new Error('Empty feed');
  const decoder=new TextDecoder();let raw='',size=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000)throw new Error('Feed too large');raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
  return parseCalendar(raw,from,to);
 }catch{return {status:'error',events:[]};}
}
