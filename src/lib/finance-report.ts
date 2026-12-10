import 'server-only';
import {serviceClient} from './supabase/admin';
import {readBookMyCoach} from './bookmycoach';
import {addDays,type FinanceEntry} from './finance';
import {parisToUtcIso} from './dates';
import {combineAgenda,type AgendaCourse} from './finance-agenda';
export async function financeReport(from:string,to:string){
 const svc=serviceClient(),start=parisToUtcIso(from,'00:00'),end=parisToUtcIso(addDays(to,1),'00:00');
 const [data,settings,sessions,external]=await Promise.all([
 svc.from('finance_entries').select('*').gte('activity_date',from).lte('activity_date',to).order('activity_date').limit(1000),
 svc.from('finance_settings').select('urssaf_bps').eq('id',true).single(),
 svc.from('sessions').select('id,title,starts_at,ends_at,group_id,status,course_types(code,label),bookings(status,participants)').gte('starts_at',start).lt('starts_at',end).limit(1000),
 readBookMyCoach(start,end)]);
 const cancelled=new Set((sessions.data??[]).filter(s=>['cancelled','blocked','suspended'].includes(s.status)).map(s=>s.id));
 const saved=((data.data??[]) as FinanceEntry[]).filter(r=>r.source!=='internal'||!r.source_ref||!cancelled.has(r.source_ref));
 const courses:AgendaCourse[]=[...(sessions.data??[]).flatMap((s:any)=>{
 if(!['open','done'].includes(s.status))return [];
 const players=(s.bookings??[]).filter((b:any)=>['confirmed','completed'].includes(b.status)).reduce((n:number,b:any)=>n+b.participants,0);
 if(!players&&!s.group_id)return [];
 return [{id:s.id,startsAt:s.starts_at,endsAt:s.ends_at,title:s.title??s.course_types?.label??'Cours',kind:s.course_types?.code,players,source:'internal' as const}];
 }),...external.events.map(e=>({...e,source:'bookmycoach' as const}))];
 const result=combineAgenda(saved,courses,new Date().toISOString());
 return {...result,bps:settings.data?.urssaf_bps??2180,unavailable:!!data.error||!!settings.error||saved.length>=1000,partial:!!sessions.error||(sessions.data?.length??0)>=1000||external.status!=='ok'};
}
