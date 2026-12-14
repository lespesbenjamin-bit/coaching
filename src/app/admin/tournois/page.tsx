import { guard } from '@/lib/backoffice';
import { parisToday } from '@/lib/campaigns';
import AdminNav from '@/components/AdminNav';
import Flash from '@/components/Flash';
import ConfirmButton from '@/components/ConfirmButton';
import { categoryOf, eventTypeLabel, statusLabel } from '@/lib/tournaments/categories';
import { setPublished, bulkPublish, deleteTournament, runSync } from './actions';
import type { Club, StoredTournament } from '@/lib/tournaments/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export const metadata = { title: 'Tournois — administration', robots: { index: false, follow: false } };
const frDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string; vue?: string; q?: string }> }) {
  const sp = await searchParams; const svc = await guard(); const today = parisToday();
  const vue = sp.vue === 'passes' ? 'passes' : sp.vue === 'brouillons' ? 'brouillons' : sp.vue === 'tous' ? 'tous' : 'avenir';
  let q = svc.from('tournoi_events').select('*').order('start_date', { ascending: vue === 'avenir' || vue === 'brouillons' }).limit(500);
  if (vue === 'avenir') q = q.gte('start_date', today); if (vue === 'passes') q = q.lt('start_date', today); if (vue === 'brouillons') q = q.eq('is_published', false);
  const [{ data, error }, { data: cl }, { data: lastLog }] = await Promise.all([q, svc.from('tournoi_clubs').select('id,name,city'), svc.from('tournoi_sync_logs').select('*').order('started_at', { ascending: false }).limit(1)]);
  const clubs = new Map(((cl ?? []) as Pick<Club, 'id' | 'name' | 'city'>[]).map(c => [c.id, c]));
  const needle = (sp.q ?? '').trim().toLowerCase();
  const list = ((data ?? []) as StoredTournament[]).filter(t => !needle || `${t.name} ${clubs.get(t.club_id ?? '')?.name ?? ''} ${clubs.get(t.club_id ?? '')?.city ?? ''}`.toLowerCase().includes(needle));
  const log = (lastLog ?? [])[0] as { status: string; started_at: string; source: string } | undefined;
  const tab = (v: string, l: string) => <a key={v} className={`btn ${vue === v ? '' : 'ghost'}`} href={`/admin/tournois?vue=${v}`}>{l}</a>;
  return (
    <main className="main"><div className="wrap">
      <AdminNav current="tournois" />
      <h1 style={{ fontSize: 30, marginBottom: 8 }}>Gestion des tournois</h1>
      <p className="muted" style={{ marginBottom: 14 }}>Les tournois publiés apparaissent sur <a href="/tournois-padel">/tournois-padel</a>. Un tournoi en brouillon reste invisible du public. Les corrections faites ici sur un tournoi importé sont conservées lors des imports suivants.</p>
      <Flash ok={sp.ok} err={sp.err} />
      {error && <div className="notice bad">Les tournois ne sont pas disponibles : la migration 022 n’est pas encore appliquée dans Supabase.</div>}
      <div className="row-actions" style={{ marginBottom: 12 }}>
        <a className="btn" href="/admin/tournois/nouveau">Ajouter un tournoi</a><a className="btn ghost" href="/admin/tournois/import">Importer un CSV</a><a className="btn ghost" href="/admin/tournois/clubs">Clubs</a><a className="btn ghost" href="/admin/tournois/journal">Journal des synchronisations</a>
        <form action={runSync}><button className="btn ghost">Lancer une synchronisation</button></form>
      </div>
      <p className="muted" style={{ marginBottom: 12, fontSize: 13 }}>Dernière synchronisation : {log ? `${new Date(log.started_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })} · ${log.source} · ${log.status}` : 'aucune'}. La source FFT / Ten’Up est désactivée tant que la variable FFT_TENUP_ENABLED=1 n’est pas définie dans Vercel ; les tournois qu’elle crée arrivent en brouillon, à vérifier avant publication. L’import CSV et la saisie manuelle fonctionnent toujours.</p>
      <div className="row-actions" style={{ marginBottom: 12 }}>{tab('avenir', 'À venir')}{tab('brouillons', 'Brouillons')}{tab('passes', 'Passés')}{tab('tous', 'Tous')}
        <form method="get" style={{ display: 'flex', gap: 6 }}><input type="hidden" name="vue" value={vue} /><input name="q" defaultValue={sp.q ?? ''} placeholder="Rechercher (nom, club, ville)" /><button className="btn ghost">Chercher</button></form>
        <form action={bulkPublish}><input type="hidden" name="to" value="on" /><ConfirmButton className="btn ghost" message="Publier tous les tournois à venir actuellement en brouillon (hors annulés) ?">Tout publier (à venir)</ConfirmButton></form>
      </div>
      {list.length === 0 ? <div className="panel empty">Aucun tournoi dans cette vue. Ajoutez-en un ou importez un fichier CSV.</div> :
        <div className="panel scroll"><table><thead><tr><th>Date</th><th>Tournoi</th><th>Club</th><th>Source</th><th>État</th><th /></tr></thead><tbody>
          {list.map(t => { const c = clubs.get(t.club_id ?? ''); return (
            <tr key={t.id}>
              <td>{frDate(t.start_date)}</td>
              <td><a href={`/admin/tournois/${t.id}`}><b>{t.name}</b></a><br /><span className="muted">{categoryOf(t.category)?.code ?? t.category} · {eventTypeLabel(t.event_type)}{t.age_category ? ` · ${t.age_category}` : ''} · {statusLabel(t.registration_status)}</span></td>
              <td>{c ? `${c.name}${c.city ? ` (${c.city})` : ''}` : <span className="muted">—</span>}{c && !('latitude' in c) ? '' : ''}</td>
              <td>{t.source}{t.manual_fields?.length ? <><br /><span className="muted" title={t.manual_fields.join(', ')}>{t.manual_fields.length} champ(s) corrigé(s)</span></> : null}</td>
              <td><span className={`badge ${t.is_published && !t.is_cancelled ? 'ok' : ''}`}>{t.is_cancelled ? 'Annulé' : t.is_published ? 'Publié' : 'Brouillon'}</span></td>
              <td><div className="row-actions">
                <form action={setPublished}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="to" value={t.is_published ? 'off' : 'on'} /><button className="btn ghost">{t.is_published ? 'Dépublier' : 'Publier'}</button></form>
                <form action={deleteTournament}><input type="hidden" name="id" value={t.id} /><ConfirmButton message="Supprimer définitivement ce tournoi ? Les favoris des joueurs disparaissent aussi.">Supprimer</ConfirmButton></form>
              </div></td>
            </tr>); })}
        </tbody></table></div>}
      {list.length >= 500 && <p className="muted">Les 500 premiers résultats sont affichés : affinez avec la recherche.</p>}
    </div></main>
  );
}
