import {describe,it,expect} from 'vitest';
import {summarize,periods,estimateFee,type FinanceEntry} from '../src/lib/finance';
describe('finance',()=>{
 it('provision on gross revenue, not margin',()=>{const r=summarize([{revenue_cents:100000,fee_cents:25000,minutes:600,fee_paid:false} as FinanceEntry],2180);expect(r.provision).toBe(21800);expect(r.net).toBe(53200);expect(r.hourly).toBe(5320);});
 it('week and month boundaries',()=>expect(periods('2026-12-10')).toEqual({week:['2026-12-07','2026-12-13'],month:['2026-12-01','2026-12-31']}));
 it('fees editable rules',()=>{expect(estimateFee('hc',90,4,0)).toBe(3000);expect(estimateFee('hp',90,4,0)).toBe(5200);expect(estimateFee('individual',60,1,0)).toBe(750);});
});
