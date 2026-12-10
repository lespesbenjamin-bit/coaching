export type Segment = 'all'|'renewal'|'inactive'|'active'|'prospect';
export function segment(type: Segment,last: string|undefined,balance: {available:number;granted:number}|undefined,now:number) {
  const cutoff=now-30*86400000;
  switch(type) {
    case 'all': return true;
    case 'renewal': return !!balance && balance.granted>0 && balance.available<=2;
    case 'inactive': return !!last && Date.parse(last)<cutoff;
    case 'active': return !!last && Date.parse(last)>=cutoff;
    case 'prospect': return !last;
  }
}
