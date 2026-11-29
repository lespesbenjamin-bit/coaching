import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/admin';
import AdminNav from '@/components/AdminNav';
import type { Summary, Funnels } from '@/lib/stats';
import StatsView, { TABS, RANGES } from './StatsView';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Statistiques — administration', robots: { index: false, follow: false } };
const NOEL = new Date('2026-11-29T16:00:00Z');

export default async function Page({ searchParams }: { searchParams: Promise<{ r?: string; tab?: string }> }) {
  if (!(await getAdminUser())) redirect('/admin/login');
  const sp = await searchParams; const range = RANGES.some(r => r[0] === sp.r) ? sp.r! : '30'; const tab = TABS.some(t => t[0] === sp.tab) ? sp.tab! : 'apercu';
  const to = new Date(Date.now() + 60_000); const from = range === 'noel' ? NOEL : new Date(Date.now() - Number(range) * 86400_000); const len = to.getTime() - from.getTime(); const pFrom = new Date(from.getTime() - len);
  const svc = serviceClient(); svc.rpc('purge_site_events').then(() => {}, () => {});
  const [a, f, p] = await Promise.all([svc.rpc('stats_summary', { p_from: from.toISOString(), p_to: to.toISOString() }), svc.rpc('stats_funnels', { p_from: from.toISOString(), p_to: to.toISOString() }), svc.rpc('stats_summary', { p_from: pFrom.toISOString(), p_to: from.toISOString() })]);
  const head = <><AdminNav current="stats" /><h1 style={{ fontSize: 30, marginBottom: 12 }}>Statistiques</h1></>;
  if (a.error || f.error) return <main className="main"><div className="wrap">{head}<div className="notice bad">Les statistiques ne sont pas encore activées : appliquez la migration 017 dans Supabase.</div></div></main>;
  return <StatsView S={a.data as Summary} F={f.data as Funnels} P={p.data as Summary} range={range} tab={tab} head={head} />;
}
