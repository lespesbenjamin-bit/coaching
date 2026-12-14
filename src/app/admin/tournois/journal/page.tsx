import { guard } from '@/lib/backoffice';
import AdminNav from '@/components/AdminNav';
import Flash from '@/components/Flash';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Journal des synchronisations — administration', robots: { index: false, follow: false } };
type Log = { id: string; source: string; status: string; trigger: string; file_name: string | null; started_at: string; finished_at: string | null; imported_count: number; updated_count: number; cancelled_count: number; skipped_count: number; error_details: string | null };
const LABEL: Record<string, string> = { running: 'En cours', success: 'Réussi', partial: 'Partiel', error: 'Échec', skipped: 'Ignoré' };
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams; const svc = await guard();
  const { data, error } = await svc.from('tournament_sync_logs').select('*').order('started_at', { ascending: false }).limit(100);
  const list = (data ?? []) as Log[];
  return (
    <main className="main"><div className="wrap">
      <AdminNav current="tournois" />
      <p><a href="/admin/tournois">← Tous les tournois</a></p>
      <h1 style={{ fontSize: 30, margin: '8px 0' }}>Journal des synchronisations</h1>
      <Flash ok={sp.ok} err={sp.err} />
      {error && <div className="notice bad">Migration 022 non appliquée dans Supabase.</div>}
      {list.length === 0 ? <div className="panel empty">Aucun import ni synchronisation pour l’instant.</div> :
        <div className="panel scroll"><table><thead><tr><th>Date</th><th>Source</th><th>Déclenchement</th><th>État</th><th>Résultat</th><th>Détails</th></tr></thead><tbody>
          {list.map(l => <tr key={l.id}><td>{new Date(l.started_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}</td><td>{l.source}{l.file_name ? <><br /><span className="muted">{l.file_name}</span></> : null}</td><td>{l.trigger === 'admin' ? 'Manuel' : 'Planifié'}</td>
            <td><span className={`badge ${l.status === 'success' ? 'ok' : ''}`}>{LABEL[l.status] ?? l.status}</span></td>
            <td>{l.imported_count} créé(s) · {l.updated_count} maj · {l.cancelled_count} annulé(s) · {l.skipped_count} ignoré(s)</td>
            <td className="muted" style={{ whiteSpace: 'pre-wrap', maxWidth: 360 }}>{l.error_details ?? ''}</td></tr>)}
        </tbody></table></div>}
    </div></main>
  );
}
