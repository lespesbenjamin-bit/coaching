import { describe,it,expect } from 'vitest';
import { buildCoachCalendar, eventForSession, tokenMatches, type FeedSession } from '../src/lib/coach-calendar-feed';
const now='2026-12-27T06:00:00Z';
const s:FeedSession={id:'a',starts_at:'2027-01-04T14:00:00Z',ends_at:'2027-01-04T15:00:00Z',updated_at:now,status:'open',group_id:null,bookings:[{status:'confirmed'}]};
describe('private coach calendar',()=>{
 it('requires an independent token',()=>{expect(tokenMatches('a'.repeat(43),'a'.repeat(43))).toBe(true);expect(tokenMatches('a'.repeat(43),'b')).toBe(false);expect(tokenMatches(undefined,'b')).toBe(false);});
 it('excludes free, cancelled and suspended sessions',()=>{expect(eventForSession({...s,bookings:[]})).toBeNull();expect(eventForSession({...s,status:'cancelled'})).toBeNull();expect(eventForSession({...s,status:'suspended'})).toBeNull();});
 it('exports pending as tentative and groups without bookings',()=>{expect(eventForSession({...s,bookings:[{status:'pending'}]})?.tentative).toBe(true);expect(eventForSession({...s,group_id:'g',bookings:[]})).not.toBeNull();});
 it('preserves UID when moved; escapes, folds and rejects duplicates',()=>{
   const e=eventForSession(s)!;const a=buildCoachCalendar([e],now),b=buildCoachCalendar([{...e,startsAt:'2027-01-04T13:00:00Z',title:'é'.repeat(80)+',;\n'}],now);
   expect(a.match(/UID:[^\r]+/)?.[0]).toBe(b.match(/UID:[^\r]+/)?.[0]);
   expect(b).toContain('\\,\\;\\n');expect(b.split('\r\n').every(l=>Buffer.byteLength(l)<=75)).toBe(true);
   expect(()=>buildCoachCalendar([e,e],now)).toThrow();
 });
});

describe('calendar pagination',()=>{
 it('retrieves multiple pages, even if server page is shorter than requested',async()=>{
   const {collectCalendarRows}=await import('../src/lib/coach-calendar-feed');
   const all=Array.from({length:501},(_,i)=>({id:String(i).padStart(4,'0')}));
   const actual=await collectCalendarRows((after,size)=>Promise.resolve({data:all.filter(x=>after===null||x.id>after).slice(0,Math.min(size,200)),error:null}));
   expect(actual).toEqual(all);
 });
 it('rejects a failed or repeated page instead of returning a truncated calendar',async()=>{
   const {collectCalendarRows}=await import('../src/lib/coach-calendar-feed');
   await expect(collectCalendarRows(()=>Promise.resolve({data:null,error:new Error('failed')}))).rejects.toThrow();
   await expect(collectCalendarRows(()=>Promise.resolve({data:[{id:'a'}],error:null}))).rejects.toThrow();
 });
});
