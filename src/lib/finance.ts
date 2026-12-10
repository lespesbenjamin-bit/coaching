export type FinanceEntry={id:string;activity_date:string;label:string;category:'coaching'|'tournoi';status:'acquis'|'potentiel'|'annule';source:'manual'|'internal'|'bookmycoach';source_ref:string|null;minutes:number;revenue_cents:number;fee_cents:number;fee_paid:boolean|null;note:string};
export const euros=(n:number)=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n/100);
export const addDays=(d:string,n:number)=>{const a=new Date(d+'T12:00:00Z');a.setUTCDate(a.getUTCDate()+n);return a.toISOString().slice(0,10)};
export function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;}
export function periods(anchor:string){const d=new Date(anchor+'T12:00:00Z');const monday=addDays(anchor,-((d.getUTCDay()+6)%7));const month=anchor.slice(0,7)+'-01';const next=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)).toISOString().slice(0,10);return {week:[monday,addDays(monday,6)] as const,month:[month,addDays(next,-1)] as const};}
export function summarize(rows:FinanceEntry[],bps:number){
 const revenue=rows.reduce((n,r)=>n+r.revenue_cents,0),fee=rows.reduce((n,r)=>n+r.fee_cents,0),minutes=rows.reduce((n,r)=>n+r.minutes,0);
 const provision=Math.round(revenue*bps/10000),net=revenue-fee-provision;
 return {revenue,fee,provision,net,margin:revenue?net/revenue*100:null,minutes,hourly:minutes?net*60/minutes:null,unpaid:rows.filter(r=>r.fee_paid===false).reduce((n,r)=>n+r.fee_cents,0)};
}
export function periodRows(rows:FinanceEntry[],range:readonly [string,string]){return rows.filter(r=>r.activity_date>=range[0]&&r.activity_date<=range[1]);}
export function estimateFee(mode:string,minutes:number,players:number,amount:number){
 if(mode==='individual')return Math.round(750*minutes/60);
 if(mode==='hc')return Math.round(500*minutes/60*players);
 if(mode==='hp')return Math.round(5200*minutes/90);
 if(mode==='manual')return amount;
 return 0;
}
