import { serviceClient } from '@/lib/supabase/admin';
import { readBookMyCoach } from '@/lib/bookmycoach';
import { buildCoachCalendar, collectCalendarRows, eventForSession, tokenMatches, type FeedEvent, type FeedSession } from '@/lib/coach-calendar-feed';
import { dayKey, parisToUtcIso } from '@/lib/dates';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
const unavailable = () => new Response('Calendrier temporairement indisponible', { status: 503, headers });

// Read-only subscription. Never use a Supabase key or a BookMyCoach URL as the token.
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!tokenMatches(process.env.COACH_CALENDAR_TOKEN, url.searchParams.get('token'))) {
    return new Response('Not found', { status: 404, headers });
  }
  try {
    const now = new Date();
    const from = new Date(now.getTime() - 30 * 86400000).toISOString();
    const to = new Date(now.getTime() + 365 * 86400000).toISOString();
    const supa = serviceClient();
    const [external, sessions, exceptions, tournaments] = await Promise.all([
      readBookMyCoach(from, to),
      collectCalendarRows<FeedSession>((after,size)=>{
        const q=supa.from('sessions').select('id,starts_at,ends_at,updated_at,status,group_id,bookings(status)').lt('starts_at',to).gt('ends_at',from).neq('status','cancelled').order('id').limit(size);
        return (after?q.gt('id',after):q) as unknown as PromiseLike<{data:FeedSession[]|null;error:unknown}>;
      }),
      collectCalendarRows<{id:string;starts_at:string;ends_at:string}>((after,size)=>{
        const q=supa.from('calendar_exceptions').select('id,starts_at,ends_at').lt('starts_at',to).gt('ends_at',from).order('id').limit(size);
        return after?q.gt('id',after):q;
      }),
      collectCalendarRows<{id:string;activity_date:string;label:string;minutes:number;updated_at:string}>((after,size)=>{
        const q=supa.from('finance_entries').select('id,activity_date,label,minutes,updated_at').eq('category','tournoi').in('status',['acquis','potentiel']).gte('activity_date',dayKey(from)).lte('activity_date',dayKey(to)).order('id').limit(size);
        return after?q.gt('id',after):q;
      }),
    ]);
    // Do not publish an incomplete snapshot: a subscriber could interpret missing items as cancellations.
    if (external.status !== 'ok') return unavailable();
    const events: FeedEvent[] = [];
    for (const s of sessions) {
      const e = eventForSession(s);
      if (e) events.push(e);
    }
    for (const e of external.events) events.push({ ...e, title: 'Cours BookMyCoach' });
    for (const e of exceptions) events.push({ id: 'unavailability:' + e.id, startsAt: e.starts_at, endsAt: e.ends_at, title: 'Indisponible' });
    for (const t of tournaments) {
      const match = t.label.match(/(?:^|\s|·)([01]?\d|2[0-3]):([0-5]\d)(?=\s|·|$)/);
      if (!match || t.minutes <= 0 || t.minutes > 1440) continue;
      const startsAt = parisToUtcIso(t.activity_date, match[1].padStart(2,'0') + ':' + match[2]);
      const endsAt = new Date(Date.parse(startsAt) + t.minutes * 60000).toISOString();
      if (startsAt < to && endsAt > from) events.push({id:'tournament:'+t.id, startsAt, endsAt, title:'Tournoi – PADEL', updatedAt:t.updated_at});
    }
    return new Response(buildCoachCalendar(events, now.toISOString()), { headers: {...headers, 'Content-Type': 'text/calendar; charset=utf-8'} });
  } catch {
    return unavailable();
  }
}
