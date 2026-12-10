import {parisToUtcIso} from './dates';
import type {FinanceEntry} from './finance';
export type HistoricalCourse={id:string;startsAt:string;endsAt:string;title:string;revenue:number;fee:number;category?:FinanceEntry["category"];status?:FinanceEntry["status"]};
export function historicalCourses(rows:FinanceEntry[],now:string):HistoricalCourse[]{
 return rows.flatMap(r=>{
  if((r.category==='coaching'&&r.status!=='acquis')||(r.category==='tournoi'&&r.status==='annule')||r.minutes<=0||r.minutes>1440)return [];
  const m=r.label.match(/(?:^|\s|·)([01]?\d|2[0-3]):([0-5]\d)(?=\s|·|$)/);
  if(!m)return [];
  const startsAt=parisToUtcIso(r.activity_date,m[1].padStart(2,'0')+':'+m[2]);
  const endsAt=new Date(Date.parse(startsAt)+r.minutes*60000).toISOString();
  if(r.category==='coaching'&&endsAt>now)return [];
  return [{id:'history:'+r.id,startsAt,endsAt,title:r.label,revenue:r.revenue_cents,fee:r.fee_cents,category:r.category,status:r.status}];
 });
}
