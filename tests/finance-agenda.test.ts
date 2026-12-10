import {describe,it,expect} from 'vitest';
import {calendarEntry,combineAgenda,type AgendaCourse} from '../src/lib/finance-agenda';
const c:AgendaCourse={id:'a',startsAt:'2026-12-10T17:00:00Z',endsAt:'2026-12-10T18:30:00Z',title:'Collectif 4 joueurs',source:'bookmycoach'};
const now='2026-12-11T00:00:00Z';
describe('agenda finance',()=>{
 it('uses same collective price in peak and off-peak',()=>{
  expect(calendarEntry(c,now)).toMatchObject({revenue_cents:10000,fee_cents:5200,status:'acquis'});
  expect(calendarEntry({...c,startsAt:'2026-12-10T08:00:00Z',endsAt:'2026-12-10T09:30:00Z'},now)).toMatchObject({revenue_cents:10000,fee_cents:3000});
 });
 it('keeps future separate and refuses unknown participants',()=>{
  expect(calendarEntry(c,'2026-12-01T00:00:00Z')?.status).toBe('potentiel');
  expect(calendarEntry({...c,title:'Collectif'},now)).toBeNull();
 });
 it('does not duplicate saved or overlapping courses',()=>{
  const saved=calendarEntry(c,now)!;
  expect(combineAgenda([saved],[c],now).rows).toHaveLength(1);
  expect(combineAgenda([],[c,{...c,id:'b',source:'internal',kind:'collectif',players:4}],now).rows).toHaveLength(1);
  expect(combineAgenda([],[],now).rows).toHaveLength(0);
 });
});
