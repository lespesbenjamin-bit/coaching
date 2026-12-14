import { notFound } from 'next/navigation';
import { guard } from '@/lib/backoffice';
import AdminNav from '@/components/AdminNav';
import Flash from '@/components/Flash';
import { CATEGORIES, AGE_CATEGORIES, EVENT_TYPES, REGISTRATION_STATUSES } from '@/lib/tournaments/categories';
import { saveTournament } from '../actions';
import type { Club, StoredTournament } from '@/lib/tournaments/types';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tournoi — administration', robots: { index: false, follow: false } };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { id } = await params; const sp = await searchParams; const svc = await guard(); const isNew = id === 'nouveau';
  if (!isNew && !uuid.test(id)) notFound();
  const [{ data: cl }, { data }] = await Promise.all([svc.from('tournament_clubs').select('id,name,city').order('name'), isNew ? Promise.resolve({ data: null }) : svc.from('tournament_events').select('*').eq('id', id).maybeSingle()]);
  if (!isNew && !data) notFound();
  const t = data as StoredTournament | null; const clubs = (cl ?? []) as Pick<Club, 'id' | 'name' | 'city'>[];
  const v = (k: keyof StoredTournament) => (t?.[k] ?? '') as string | number;
  const imported = t && t.source !== 'manual';
  return (
    <main className="main"><div className="wrap">
      <AdminNav current="tournois" />
      <p><a href="/admin/tournois">← Tous les tournois</a></p>
      <h1 style={{ fontSize: 30, margin: '8px 0' }}>{isNew ? 'Nouveau tournoi' : t!.name}</h1>
      <Flash ok={sp.ok} err={sp.err} />
      {imported && <div className="notice">Tournoi importé (source : {t!.source}). Les champs que tu modifies ici sont conservés lors des prochains imports{t!.manual_fields.length ? ` — déjà protégés : ${t!.manual_fields.join(', ')}` : ''}.</div>}
      <form action={saveTournament} className="form panel" style={{ padding: 16, maxWidth: 720 }}>
        {!isNew && <input type="hidden" name="id" value={id} />}
        <label>Nom<input name="name" required maxLength={160} defaultValue={v('name')} /></label>
        <label>Catégorie FFT<select name="category" defaultValue={String(v('category') || 'P100')}>{CATEGORIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}</select></label>
        <label>Type d’épreuve<select name="event_type" defaultValue={String(v('event_type') || 'hommes')}>{EVENT_TYPES.map(e => <option key={e.code} value={e.code}>{e.label}</option>)}</select></label>
        <label>Catégorie d’âge (jeunes, vétérans)<select name="age_category" defaultValue={String(v('age_category'))}><option value="">—</option>{AGE_CATEGORIES.map(a => <option key={a}>{a}</option>)}</select></label>
        <label>Club<select name="club_id" defaultValue={String(v('club_id'))}><option value="">— aucun —</option>{clubs.map(c => <option key={c.id} value={c.id}>{c.name}{c.city ? ` (${c.city})` : ''}</option>)}</select></label>
        <label>Date de début<input type="date" name="start_date" required defaultValue={v('start_date')} /></label>
        <label>Date de fin (vide = même jour)<input type="date" name="end_date" defaultValue={t && t.end_date !== t.start_date ? t.end_date : ''} /></label>
        <label>Heure de début (HH:MM)<input name="start_time" placeholder="09:00" defaultValue={String(v('start_time')).slice(0, 5)} /></label>
        <label>Date limite d’inscription<input type="date" name="registration_deadline" defaultValue={v('registration_deadline')} /></label>
        <label>Statut des inscriptions (à renseigner seulement si tu le sais)<select name="registration_status" defaultValue={String(v('registration_status') || 'unknown')}>{REGISTRATION_STATUSES.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}</select></label>
        <label>Lien d’inscription (https://…)<input name="registration_url" inputMode="url" defaultValue={v('registration_url')} /></label>
        <label>Lien de la source (page officielle)<input name="source_url" inputMode="url" defaultValue={v('source_url')} /></label>
        <label>Prix par joueur (€)<input name="entry_fee" inputMode="decimal" defaultValue={v('entry_fee')} /></label>
        <label>Nombre de paires<input name="number_of_pairs" type="number" min={0} max={500} defaultValue={v('number_of_pairs')} /></label>
        <label>Description (1000 caractères max)<textarea name="description" rows={4} maxLength={1000} defaultValue={v('description')} /></label>
        <label className="check"><input type="checkbox" name="is_published" defaultChecked={t?.is_published ?? false} /> Publié sur le site</label>
        <label className="check"><input type="checkbox" name="is_cancelled" defaultChecked={t?.is_cancelled ?? false} /> Tournoi annulé (reste visible, signalé comme annulé)</label>
        <button className="btn">{isNew ? 'Créer le tournoi' : 'Enregistrer'}</button>
      </form>
    </div></main>
  );
}
