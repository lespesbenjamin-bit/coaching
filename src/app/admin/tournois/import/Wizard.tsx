'use client';
import { useActionState } from 'react';
import { previewCsv, applyCsv, type Preview } from '../actions';

const KIND: Record<string, string> = { create: 'Créé', update: 'Mis à jour', unchanged: 'Inchangé', skip: 'Ignoré', cancel: 'Annulé' };
export default function Wizard() {
  const [p, action, pending] = useActionState<Preview | null, FormData>(previewCsv, null);
  return (
    <div>
      <form action={action} className="form panel" style={{ padding: 16, maxWidth: 720 }}>
        <label>Fichier CSV (2 Mo max)<input type="file" name="file" accept=".csv,text/csv,text/plain" /></label>
        <label>… ou colle le contenu ici<textarea name="text" rows={4} placeholder="id;nom;categorie;…" /></label>
        <label className="check"><input type="checkbox" name="publishNew" /> Publier directement les nouveaux tournois (sinon : brouillons à vérifier)</label>
        <label className="check"><input type="checkbox" name="markMissing" /> Marquer « annulés » les tournois à venir de la source CSV absents du fichier</label>
        <button className="btn" disabled={pending}>{pending ? 'Analyse…' : 'Analyser le fichier'}</button>
      </form>
      {p && !p.ok && <div className="notice bad" role="alert" style={{ marginTop: 12 }}>{p.error}</div>}
      {p?.ok && (
        <section style={{ marginTop: 16 }}>
          <h2>Aperçu avant import</h2>
          <p><b>{p.counts.create}</b> à créer · <b>{p.counts.update}</b> à mettre à jour · <b>{p.counts.unchanged}</b> inchangé(s) · <b>{p.counts.skip}</b> ignoré(s) · <b>{p.counts.cancel}</b> à annuler · <b>{p.newClubs}</b> nouveau(x) club(s) · <b>{p.errors.length}</b> ligne(s) en erreur</p>
          {p.unknownHeaders.length > 0 && <div className="notice">Colonnes non reconnues (ignorées) : {p.unknownHeaders.join(', ')}</div>}
          {p.errors.length > 0 && <div className="notice bad"><b>Lignes refusées (non importées) :</b><ul>{p.errors.map((e, i) => <li key={i}>Ligne {e.line} : {e.message}</li>)}</ul></div>}
          <div className="panel scroll" style={{ margin: '10px 0' }}><table><thead><tr><th>Ligne</th><th>Action</th><th>Tournoi</th><th>Club</th><th>Détail</th></tr></thead><tbody>
            {p.rows.map((r, i) => <tr key={i}><td>{r.line || '—'}</td><td><span className={`badge ${r.kind === 'create' || r.kind === 'update' ? 'ok' : ''}`}>{KIND[r.kind]}</span></td><td>{r.name}<br /><span className="muted">{r.category} · {r.start_date}</span></td><td>{r.clubLabel}</td>
              <td className="muted">{r.reason}{r.changed.length ? `Champs : ${r.changed.join(', ')}. ` : ''}{r.protectedFields.length ? `Corrections manuelles conservées : ${r.protectedFields.join(', ')}. ` : ''}{r.warnings.join(' ')}</td></tr>)}
          </tbody></table></div>
          {p.rows.length >= 400 && <p className="muted">Les 400 premières lignes sont affichées ; l’import traitera tout le fichier.</p>}
          <form action={applyCsv}>
            <input type="hidden" name="csv" value={p.csv} /><input type="hidden" name="fileName" value={p.fileName} />
            {p.publishNew && <input type="hidden" name="publishNew" value="on" />}{p.markMissing && <input type="hidden" name="markMissing" value="on" />}
            <button className="btn" disabled={p.counts.create + p.counts.update + p.counts.cancel === 0}>Confirmer l’import</button>
            <span className="muted"> {p.publishNew ? 'Les nouveaux tournois seront publiés.' : 'Les nouveaux tournois seront créés en brouillon.'} Le fichier est ré-analysé à la confirmation.</span>
          </form>
        </section>)}
    </div>
  );
}
