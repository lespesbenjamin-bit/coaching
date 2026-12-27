import {describe,it,expect} from 'vitest';
import {parseCalendar} from '../src/lib/bookmycoach';
const wrap=(events:string)=>'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'+events+'\r\nEND:VCALENDAR';
const event=(uid:string,extra='')=>'BEGIN:VEVENT\r\nUID:'+uid+'\r\nDTSTART:20261210T090000Z\r\nDTEND:20261210T100000Z\r\nSUMMARY:Cours individuel\r\n'+extra+'END:VEVENT';
describe('BookMyCoach calendar',()=>{
 it('imports confirmed events without duplication',()=>{const r=parseCalendar(wrap(event('1')+'\r\n'+event('1')),'2026-12-10','2026-12-11');expect(r.status).toBe('ok');expect(r.events).toHaveLength(1);expect(r.events[0].startsAt).toBe('2026-12-10T09:00:00.000Z');});
 it('ignores cancelled events',()=>expect(parseCalendar(wrap(event('1','STATUS:CANCELLED\r\n')),'2026-12-10','2026-12-11').events).toEqual([]));
 it('converts Paris local time',()=>expect(parseCalendar(wrap(event('1').replace('DTSTART:20261210T090000Z','DTSTART;TZID=Europe/Paris:20261210T090000').replace('DTEND:20261210T100000Z','DTEND;TZID=Europe/Paris:20261210T100000')),'2026-12-10','2026-12-11').events[0].startsAt).toBe('2026-12-10T08:00:00.000Z'));
});

describe('BookMyCoach revisions',()=>{
 it('ignores a stale confirmation following a cancellation',()=>{
   const r=parseCalendar(wrap(event('same','SEQUENCE:2\r\nSTATUS:CANCELLED\r\n')+'\r\n'+event('same','SEQUENCE:1\r\n')),'2026-12-10','2026-12-11');
   expect(r.events).toEqual([]);expect(r.status).toBe('ok');
 });
 it('keeps the newest reschedule independent of order',()=>{
   const newer=event('same','SEQUENCE:2\r\n').replace('T090000Z','T110000Z').replace('T100000Z','T120000Z');
   const r=parseCalendar(wrap(newer+'\r\n'+event('same','SEQUENCE:1\r\n')),'2026-12-10','2026-12-11');
   expect(r.events).toHaveLength(1);expect(r.events[0].startsAt).toBe('2026-12-10T11:00:00.000Z');
 });
});
