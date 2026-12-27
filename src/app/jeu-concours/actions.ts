'use server';
import { serviceClient } from '@/lib/supabase/admin';

export type CheckResult = 'won' | 'lost' | 'waiting' | 'invalid' | 'unavailable';

/** Vérification en lecture seule. Aucun tirage, aucun nom/e-mail, aucune liste de tickets ni numéro gagnant retournés. */
export async function checkContestCode(raw: unknown): Promise<CheckResult> {
  if(typeof raw !== 'string'||raw.length>24) return 'invalid';
  const code=raw.trim().toUpperCase().replace(/\s/g,'');
  if(!/^NOEL26-\d{4,8}$/.test(code)) return 'invalid';
  try {
    const svc=serviceClient();
    const {data:c,error:ce}=await svc.from('contests').select('id,status').eq('code_prefix','NOEL26').maybeSingle();
    if(ce||!c||['draft','archived'].includes(c.status)) return 'unavailable';
    const {data:t,error:te}=await svc.from('contest_tickets').select('id,status')
      .eq('contest_id',c.id).eq('code',code).maybeSingle();
    if(te) return 'unavailable';
    if(!t||t.status!=='valid') return 'invalid';
    if(c.status!=='drawn') return 'waiting';
    const {data:d,error:de}=await svc.from('contest_draws').select('id')
      .eq('contest_id',c.id).eq('kind','official').is('voided_at',null)
      .not('validated_at','is',null).maybeSingle();
    if(de) return 'unavailable';
    if(!d) return 'waiting';
    const {data:w,error:we}=await svc.from('contest_winners').select('id')
      .eq('draw_id',d.id).eq('ticket_id',t.id).eq('role','winner').maybeSingle();
    if(we) return 'unavailable';
    // Recontrôle avant révélation : un tirage annulé entre les requêtes ne doit pas être publié.
    const {data:still,error:se}=await svc.from('contest_draws').select('id')
      .eq('id',d.id).eq('kind','official').is('voided_at',null).not('validated_at','is',null).maybeSingle();
    if(se) return 'unavailable';
    if(!still) return 'waiting';
    return w ? 'won' : 'lost';
  }catch{return 'unavailable';}
}
