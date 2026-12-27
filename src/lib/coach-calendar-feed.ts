import { createHash, timingSafeEqual } from 'node:crypto';

export type FeedEvent = {
  id: string; startsAt: string; endsAt: string; title: string;
  tentative?: boolean; updatedAt?: string;
};
export type FeedSession = {
  id: string; starts_at: string; ends_at: string; updated_at: string;
  status: string; group_id: string | null;
  bookings: { status: string }[] | null;
};
export function validCalendarToken(token: string | undefined): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43,128}$/.test(token);
}
export function tokenMatches(expected: string | undefined, provided: string | null): boolean {
  if (!validCalendarToken(expected) || !provided || provided.length > 128) return false;
  const digest = (v: string) => createHash('sha256').update(v).digest();
  return timingSafeEqual(digest(expected), digest(provided));
}
const PAGE_SIZE = 250;
/** Fail closed if a page is unavailable or the maximum window is unusually large. */
export async function collectCalendarRows<T extends {id:string}>(load: (after: string | null, size: number) => PromiseLike<{data:T[]|null;error:unknown}>): Promise<T[]> {
  const rows:T[]=[]; let cursor:string|null=null;
  for(let page=0;page<41;page++){
    const {data,error}=await load(cursor,PAGE_SIZE);
    if(error||!data)throw new Error('Calendar page unavailable');
    for(const row of data){
      if(!row.id||cursor!==null&&row.id<=cursor)throw new Error('Calendar page out of order');
      rows.push(row);cursor=row.id;
    }
    if(!data.length)return rows;
    if(rows.length>10000)throw new Error('Calendar window exceeds safety limit');
  }
  throw new Error('Calendar pagination incomplete');
}
export function eventForSession(s: FeedSession): FeedEvent | null {
  if (s.status === 'cancelled' || s.status === 'suspended') return null;
  const booked = s.bookings?.some(b => ['confirmed', 'completed'].includes(b.status));
  const pending = s.bookings?.some(b => b.status === 'pending');
  if (s.status !== 'blocked' && s.status !== 'done' && !s.group_id && !booked && !pending) return null;
  return {
    id: 'session:' + s.id, startsAt: s.starts_at, endsAt: s.ends_at, updatedAt: s.updated_at,
    title: s.status === 'blocked' ? 'Indisponible' : s.group_id ? 'Cours collectif – PADEL' : 'Cours – PADEL',
    tentative: !!pending && !booked && !s.group_id && s.status === 'open',
  };
}
const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const escapeText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
// RFC 5545: 75 octets, including the leading continuation space.
function fold(line: string): string {
  let out = '', part = '', bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) { out += part + '\r\n'; part = ' '; bytes = 1; }
    part += char; bytes += size;
  }
  return out + part;
}
export function buildCoachCalendar(events: FeedEvent[], now: string): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Coach Padel Toulouse//Agenda coach//FR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Coach Padel Toulouse'];
  const seen = new Set<string>();
  for (const e of [...events].sort((a,b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id))) {
    if (seen.has(e.id)) throw new Error('Duplicate event identity');
    seen.add(e.id);
    if (!(Date.parse(e.startsAt) < Date.parse(e.endsAt))) throw new Error('Invalid event interval');
    const uid = createHash('sha256').update(e.id).digest('hex') + '@coachpadeltoulouse.fr';
    lines.push('BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + stamp(e.updatedAt ?? now), 'DTSTART:' + stamp(e.startsAt), 'DTEND:' + stamp(e.endsAt), 'SUMMARY:' + escapeText(e.title), 'STATUS:' + (e.tentative ? 'TENTATIVE' : 'CONFIRMED'), 'TRANSP:OPAQUE', 'CLASS:PRIVATE', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
