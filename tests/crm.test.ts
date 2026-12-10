import { describe,it,expect } from 'vitest';
import { segment } from '../src/lib/crm';
describe('segments CRM',()=>{
 const now=Date.parse('2026-12-10T00:00:00Z');
 it('ne confond pas absence connue et inactivité',()=>{
   expect(segment('inactive',undefined,undefined,now)).toBe(false);
   expect(segment('prospect',undefined,undefined,now)).toBe(true);
   expect(segment('inactive','2026-11-01',undefined,now)).toBe(true);
   expect(segment('active','2026-12-11',undefined,now)).toBe(true);
 });
 it('détecte seulement les crédits réellement attribués',()=>{
   expect(segment('renewal',undefined,{available:2,granted:10},now)).toBe(true);
   expect(segment('renewal',undefined,{available:0,granted:0},now)).toBe(false);
   expect(segment('renewal',undefined,{available:3,granted:10},now)).toBe(false);
 });
});
