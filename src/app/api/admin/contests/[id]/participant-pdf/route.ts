import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/admin';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { z } from 'zod';
export const dynamic='force-dynamic'; export const runtime='nodejs';
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
  if(!(await getAdminUser())) return new NextResponse('Non autorisé',{status:401});
  const {id}=await params; const ticket=new URL(req.url).searchParams.get('ticket');
  if(!z.string().uuid().safeParse(id).success||!z.string().uuid().safeParse(ticket).success)return new NextResponse('Requête invalide',{status:400});
  const svc=serviceClient();
  const {data:t,error:te}=await svc.from('contest_tickets').select('buyer_name,buyer_email_norm').eq('contest_id',id).eq('id',ticket).eq('status','valid').single();
  if(te||!t)return new NextResponse('Participant introuvable',{status:404});
  const {data:c,error:ce}=await svc.from('contests').select('name,code_prefix,prize_label').eq('id',id).single();
  const {data:rows,error:re}=await svc.from('contest_tickets').select('code').eq('contest_id',id).eq('buyer_email_norm',t.buyer_email_norm).eq('status','valid').order('number');
  if(ce||re||!c||!rows?.length)return new NextResponse('Données indisponibles',{status:503});
  const pdf=await PDFDocument.create(); const bold=await pdf.embedFont(StandardFonts.HelveticaBold);const reg=await pdf.embedFont(StandardFonts.Helvetica);
  const ink=rgb(.043,.051,.047),volt=rgb(.851,1,.247),white=rgb(1,1,1),grey=rgb(.78,.81,.76);
  const safe=(s:string)=>Array.from(s).filter(ch=>{try{reg.encodeText(ch);return true;}catch{return false;}}).join('');
  for(let offset=0;offset<rows.length;offset+=20){
    const p=pdf.addPage([595,842]);const text=(s:string,x:number,y:number,size:number,font=reg,color=white)=>p.drawText(safe(s),{x,y,size,font,color,maxWidth:515});
    p.drawRectangle({x:0,y:0,width:595,height:842,color:ink});p.drawRectangle({x:36,y:754,width:48,height:48,color:volt});
    text('BL',45,768,24,bold,ink);text('Benjamin Lespes',96,782,17,bold);text('COACH PADEL TOULOUSE',96,765,10,bold,volt);
    text('JEU CONCOURS DE NOËL',36,711,15,bold,volt);text('Vos numéros de participation',36,675,25,bold);
    text('Réservé à : '+t.buyer_name,36,637,14);text(rows.length+' numéro(s) éligible(s) - À conserver',36,613,12,reg,grey);
    rows.slice(offset,offset+20).forEach((row,i)=>{const x=36+(i%2)*265, y=557-Math.floor(i/2)*39;p.drawRectangle({x,y:y-10,width:250,height:32,color:volt});text(row.code,x+12,y,15,bold,ink);});
    text('Un pack de 10 heures de coaching individuel à gagner.',36,139,14,bold);
    text('Découvrez vos résultats sur coachpadeltoulouse.fr/jeu-concours',36,112,12,reg,grey);
    text('Document personnel. Ne pas partager. Ce document ne vaut pas un bon cadeau.',36,89,10,reg,grey);
    text('Page '+(offset/20+1)+' / '+Math.ceil(rows.length/20),36,60,10,reg,grey);
  }
  const bytes=await pdf.save();return new NextResponse(Buffer.from(bytes),{headers:{'content-type':'application/pdf','content-disposition':'attachment; filename="numeros-concours-'+c.code_prefix.toLowerCase()+'.pdf"','cache-control':'private, no-store'}});
}
