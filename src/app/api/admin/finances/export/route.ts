import {NextResponse} from 'next/server';
import ExcelJS from 'exceljs';
import {getAdminUser} from '@/lib/auth';
import {serviceClient} from '@/lib/supabase/admin';
import {periods,validDate,summarize,type FinanceEntry} from '@/lib/finance';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(req:Request){
 if(!await getAdminUser())return NextResponse.json({error:'Non autorisé'},{status:401});
 const p=new URL(req.url).searchParams,date=p.get('date')??'',period=p.get('period');
 if(!validDate(date)||!['day','week','month'].includes(period??''))return NextResponse.json({error:'Période invalide'},{status:400});
 const range=period==='day'?[date,date]:period==='week'?periods(date).week:periods(date).month;
 const svc=serviceClient();const [r,s]=await Promise.all([svc.from('finance_entries').select('*').gte('activity_date',range[0]).lte('activity_date',range[1]).order('activity_date').limit(1000),svc.from('finance_settings').select('urssaf_bps').eq('id',true).single()]);
 if(r.error||s.error||!s.data||r.data.length>=1000)return NextResponse.json({error:'Export incomplet ou indisponible'},{status:503});
 const rows=r.data as FinanceEntry[],bps=s.data.urssaf_bps,wb=new ExcelJS.Workbook();
 const clubOnly=p.get('kind')==='club';
 if(!clubOnly){
 const ws=wb.addWorksheet('Journal privé');ws.addRow(['Date','Libellé','Activité','Origine','Statut','Durée min','CA €','Redevance €','Provision €','Net estimé €','Redevance réglée','Note']);
 for(const e of rows){const a=summarize([e],bps);ws.addRow([e.activity_date,e.label,e.category,e.source,e.status,e.minutes,e.revenue_cents/100,e.fee_cents/100,a.provision/100,a.net/100,e.fee_paid===null?'Inconnu':e.fee_paid?'Oui':'Non',e.note]);}
 }
 const fees=wb.addWorksheet('Redevance club');fees.addRow(['Date','Cours','Durée min','Redevance €','Réglée']);for(const e of rows.filter(x=>x.status==='acquis'&&x.category==='coaching'&&x.fee_cents>0))fees.addRow([e.activity_date,e.label,e.minutes,e.fee_cents/100,e.fee_paid===null?'Inconnu':e.fee_paid?'Oui':'Non']);fees.addRow(['Total restant','','',rows.filter(e=>e.status==='acquis'&&e.category==='coaching'&&e.fee_paid===false).reduce((n,e)=>n+e.fee_cents,0)/100]);
 if(!clubOnly){const summary=wb.addWorksheet('Synthèse privée');summary.addRow(['Activité','Statut','CA €','Frais €','Provision €','Net €','Heures']);for(const cat of ['coaching','tournoi','total'])for(const status of ['acquis','potentiel','projeté']){const a=summarize(rows.filter(e=>(cat==='total'||e.category===cat)&&(status==='projeté'?e.status!=='annule':e.status===status)),bps);summary.addRow([cat,status,a.revenue/100,a.fee/100,a.provision/100,a.net/100,a.minutes/60]);}summary.addRow(['Taux provision',bps/100+' %']);}
 for(const sheet of wb.worksheets){sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF172033'}};sheet.columns.forEach(c=>c.width=23);sheet.views=[{state:'frozen',ySplit:1}];}
 return new NextResponse(Buffer.from(await wb.xlsx.writeBuffer()),{headers:{'cache-control':'no-store','content-type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','content-disposition':'attachment; filename="'+(clubOnly?'redevance-':'finances-')+range[0]+'-'+range[1]+'.xlsx"'}});
}
