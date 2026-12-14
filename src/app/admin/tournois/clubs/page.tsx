import { guard } from '@/lib/backoffice';
import AdminNav from '@/components/AdminNav';
import Flash from '@/components/Flash';
import ConfirmButton from '@/components/ConfirmButton';
import { saveClub, deleteClub } from '../actions';
import type { Club } from '@/lib/tournaments/types';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Clubs de padel — administration', robots: { index: false, follow: false } };
function Fields({ c }: { c?: Club }) {
  return <>
    {c && <input type="hidden" name="id" value={c.id} />}
    <label>Nom du club<input name="name" required maxLength={120} defaultValue={c?.name ?? ''} /></label>
    <label>Adresse<input name="address" maxLength={200} defaultValue={c?.address ?? ''} /></label>
    <label>Ville<input name="city" maxLength={80} defaultValue={c?.city ?? ''} /></label>
    <label>Code postal<input name="postal_code" inputMode="numeric" maxLength={5} defaultValue={c?.postal_code ?? ''} /></label>
    <label>Département (déduit du code postal si vide)<input name="department" maxLength={3} defaultValue={c?.department ?? ''} /></label>
    <label>Latitude (vide = recherche automatique via l’adresse)<input name="latitude" inputMode="decimal" defaultValue={c?.latitude ?? ''} /></label>
    <label>Longitude<input name="longitude" inputMode="decimal" defaultValue={c?.longitude ?? ''} /></label>
    <label>Site web (https://…)<input name="website" inputMode="url" defaultValue={c?.website ?? ''} /></label>
  </>;
}
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams; const svc = await guard();
  const { data, error } = await svc.from('tournament_clubs').select('*').order('name').limit(2000);
  const list = (data ?? []) as Club[]; const noGps = list.filter(c => c.latitude === null).length;
  return (
    <main className="main"><div className="wrap">
      <AdminNav current="tournois" />
      <p><a href="/admin/tournois">← Tous les tournois</a></p>
      <h1 style={{ fontSize: 30, margin: '8px 0' }}>Clubs de padel</h1>
      <p className="muted" style={{ marginBottom: 12 }}>Un club sans coordonnées GPS n’apparaît pas sur la carte et ne peut pas être filtré par distance (ses tournois restent visibles avec « Chercher partout en France »).{noGps ? <> <b>{noGps}</b> club(s) sans coordonnées.</> : null}</p>
      <Flash ok={sp.ok} err={sp.err} />
      {error && <div className="notice bad">Migration 022 non appliquée dans Supabase.</div>}
      <div className="grid2">
        <section>{list.length === 0 ? <div className="panel empty">Aucun club. Ils sont créés automatiquement à l’import CSV, ou avec le formulaire.</div> : list.map(c => (
          <details key={c.id} className="panel" style={{ padding: 14, marginBottom: 10 }}>
            <summary style={{ cursor: 'pointer' }}><b>{c.name}</b> <span className={`badge ${c.latitude !== null ? 'ok' : ''}`}>{c.latitude !== null ? 'GPS ok' : 'Sans GPS'}</span><br /><span className="muted">{[c.city, c.postal_code].filter(Boolean).join(' ')}</span></summary>
            <form action={saveClub} className="form" style={{ marginTop: 10 }}><Fields c={c} /><button className="btn">Enregistrer</button></form>
            <form action={deleteClub} style={{ marginTop: 8 }}><input type="hidden" name="id" value={c.id} /><ConfirmButton message="Supprimer ce club ?">Supprimer</ConfirmButton></form>
          </details>))}
        </section>
        <aside><form action={saveClub} className="form panel" style={{ padding: 16 }}><h2>Nouveau club</h2><Fields /><button className="btn">Ajouter</button></form></aside>
      </div>
    </div></main>
  );
}
