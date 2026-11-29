import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/admin';
import { publicName } from '@/lib/contests';
import Presentation from './Presentation';
import './presentation.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tirage au sort — présentation', robots: { index: false, follow: false } };

/** Mode présentation : plein écran, AUCUNE donnée personnelle chargée dans la page (numéros de tickets seulement). */
export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  if (!(await getAdminUser())) redirect('/admin/login');
  const { id } = await searchParams; const svc = serviceClient();
  const { data: c } = await svc.from('contests').select('id,name,prize_label,status,winners_count,substitutes_count').eq('id', id ?? '').maybeSingle();
  if (!c) return <main className="pres"><p>Concours introuvable.</p></main>;
  const { data: t } = await svc.from('contest_tickets').select('code').eq('contest_id', c.id).eq('status', 'valid').order('number');
  const codes = (t ?? []).map(x => x.code); const sample = codes.length <= 400 ? codes : codes.filter((_, i) => i % Math.ceil(codes.length / 400) === 0);
  const { data: d } = await svc.from('contest_draws').select('id,created_at,validated_at,contest_winners(rank,role,contest_tickets(code,buyer_name))').eq('contest_id', c.id).eq('kind', 'official').is('voided_at', null).maybeSingle();
  const existing = d ? [...(d.contest_winners as any[])].sort((a, b) => a.rank - b.rank).map(w => ({ rank: w.rank, role: w.role, code: w.contest_tickets.code, label: publicName(w.contest_tickets.buyer_name) })) : null;
  return <Presentation contestId={c.id} name={c.name} prize={c.prize_label} status={c.status} eligible={codes.length} sample={sample} existing={existing} winnersCount={c.winners_count} />;
}
