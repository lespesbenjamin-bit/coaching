'use server';
import {getAdminUser} from '@/lib/auth';
import {serviceClient} from '@/lib/supabase/admin';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {validDate} from '@/lib/finance';
const money=z.string().regex(/^\d{1,5}(?:[.,]\d{1,2})?$/).transform(v=>Math.round(Number(v.replace(',','.'))*100));
const form=z.object({id:z.string().uuid().or(z.literal('')),activity_date:z.string().refine(validDate),label:z.string().trim().min(1).max(200),category:z.enum(['coaching','tournoi']),status:z.enum(['acquis','potentiel','annule']),source:z.enum(['manual','internal','bookmycoach']),source_ref:z.string().max(100),minutes:z.coerce.number().int().min(0).max(1440),revenue:money,fee:money,note:z.string().max(1000),fee_paid:z.boolean().nullable()});
const go=(date:string,err?:string,tab?:string)=>{revalidatePath('/admin/finances');redirect('/admin/finances?date='+encodeURIComponent(date)+(tab==='tournois'?'&tab=tournois':'')+(err?'&error='+encodeURIComponent(err):''));};
export async function saveEntry(fd:FormData){
 if(!await getAdminUser())redirect('/admin/login');
 const p=form.safeParse({...Object.fromEntries(fd),id:fd.get('id')??'',source_ref:fd.get('source_ref')??'',note:fd.get('note')??'',fee_paid:fd.get('fee_paid')==='unknown'?null:fd.get('fee_paid')==='yes'});
 const anchor=String(fd.get('anchor')??'');const date=validDate(anchor)?anchor:new Date().toISOString().slice(0,10);
 if(!p.success)go(date,'Vérifiez les champs.');
 if(!p.success)return;
 const {id,revenue,fee,source_ref,...rest}=p.data;
 if((rest.source==='manual'&&source_ref)||(rest.source!=='manual'&&!source_ref))go(date,'Source invalide.');
 const record={...rest,revenue_cents:revenue,fee_cents:fee,source_ref:source_ref||null,updated_at:new Date().toISOString()};
 const svc=serviceClient();const r=id?await svc.from('finance_entries').update(record).eq('id',id):await svc.from('finance_entries').insert(record);
 go(date,r.error?(r.error.code==='23505'?'Cette séance est déjà renseignée.':'Enregistrement impossible.') : undefined,p.data.category==='tournoi'?'tournois':undefined);
}
export async function saveSettings(fd:FormData){
 if(!await getAdminUser())redirect('/admin/login');
 const rate=String(fd.get('rate')??'').replace(',','.');const n=Number(rate);const date=String(fd.get('anchor')??'');
 if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(rate)||!Number.isFinite(n)||n<0||n>100)go(validDate(date)?date:new Date().toISOString().slice(0,10),'Taux invalide.');
 const r=await serviceClient().from('finance_settings').upsert({id:true,urssaf_bps:Math.round(n*100)});
 go(validDate(date)?date:new Date().toISOString().slice(0,10),r.error?'Paramètres non enregistrés.':undefined);
}
