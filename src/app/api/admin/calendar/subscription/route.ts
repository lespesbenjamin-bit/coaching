import { getAdminUser } from '@/lib/auth';
import { validCalendarToken } from '@/lib/coach-calendar-feed';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const headers = {'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
export async function GET() {
  if (!(await getAdminUser())) return Response.json({error:'Non autorisé'},{status:401,headers});
  const token=process.env.COACH_CALENDAR_TOKEN;
  if (!validCalendarToken(token) || !process.env.BOOKMYCOACH_CALENDAR_URL?.trim()) return Response.json({error:'Abonnement non configuré'},{status:503,headers});
  return Response.json({path:'/api/calendar/coach?token='+encodeURIComponent(token)},{headers});
}
