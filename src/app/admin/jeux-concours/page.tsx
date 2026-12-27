import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/admin';
import { euros } from '@/lib/dates';
import AdminNav from '@/components/AdminNav';
import Flash from '@/components/Flash';
import ConfirmButton from '@/components/ConfirmButton';
import { CONTEST_COLS, aggregate, loadTickets, type TicketFull } from '@/lib/contests-data';
import { fmtDateTime, paris, type Contest } from '@/lib/contests';
import { saveContest, closeContest, addFreeTicket, runDraw, validateDraw, voidDraw, notifyWinner, repairPurchaseTickets } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Jeux concours — administration', robots: { index: false, follow: false } };
const ST: Record<string, string> = { draft: 'Brouillon', scheduled: 'Programmé', active: 'En cours', closed: 'Clos — en attente du tirage', drawn: 'Tiré au sort', archived: 'Archivé' };
const TABS: [string, string][] = [['apercu', 'Vue d’ensemble'], ['participants', 'Participants'], ['tickets', 'Tickets'], ['tirage', 'Tirage au sort'], ['parametres', 'Paramètres']];
type DrawRow = { id: string; kind: string; eligible_count: number; eligible_hash: string; created_by: string; created_at: string; validated_at: string | null; voided_at: string | null; void_reason: string | null; contest_winners: { rank: number; role: string; ticket_id: string; notified_at: string | null }[] };

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string; tab?: string; q?: string; ok?: string; err?: string }> }) {
  if (!(await getAdminUser())) redirect('/admin/login');
  const sp = await searchParams; const svc = serviceClient();
  const { data: all, error } = await svc.from('contests').select(CONTEST_COLS).order('starts_at', { ascending: false });
  const nav = <><AdminNav current="jeux" /><h1 style={{ fontSize: 30, marginBottom: 16 }}>Jeux concours</h1><Flash ok={sp.ok} err={sp.err} /></>;
  if (error) return <main className="main"><div className="wrap">{nav}<div className="notice bad">La migration 015 (jeux concours) n’est pas encore appliquée dans Supabase.</div></div></main>;
  const contests = (all ?? []) as Contest[]; const c = contests.find(x => x.id === sp.id) ?? contests[0];
  if (!c) return <main className="main"><div className="wrap">{nav}<div className="panel empty">Aucun jeu concours.</div></div></main>;
  const tab = TABS.some(t => t[0] === sp.tab) ? sp.tab! : 'apercu'; const href = (t: string) => `/admin/jeux-concours?id=${c.id}&tab=${t}`;
  const tickets = await loadTickets(c.id); const people = aggregate(tickets); const valid = tickets.filter(t => t.status === 'valid');
  const [{ data: rules }, { data: audit }, { data: draws }] = await Promise.all([
    svc.from('contest_rules').select('product_code,tickets').eq('contest_id', c.id),
    svc.from('contest_audit').select('id,at,actor,action,detail').eq('contest_id', c.id).order('at', { ascending: false }).limit(tab === 'apercu' ? 12 : 60),
    svc.from('contest_draws').select('id,kind,eligible_count,eligible_hash,created_by,created_at,validated_at,voided_at,void_reason,contest_winners(rank,role,ticket_id,notified_at)').eq('contest_id', c.id).order('created_at', { ascending: false }),
  ]);
  const ruleOf = (code: string) => (rules ?? []).find(r => r.product_code === code)?.tickets ?? 0; const byId = new Map(tickets.map(t => [t.id, t]));
  const exp = (kind: string) => <>{' '}<a className="btn ghost" href={`/api/admin/contests/${c.id}/export?kind=${kind}&format=csv`}>CSV</a> <a className="btn ghost" href={`/api/admin/contests/${c.id}/export?kind=${kind}&format=xlsx`}>Excel</a></>;
  const q = (sp.q ?? '').trim().toLowerCase(); const shown = q ? tickets.filter(t => (t.code + t.buyer_name + t.buyer_email_norm).toLowerCase().includes(q)) : tickets;
  const open = ['active', 'scheduled'].includes(c.status); const official = ((draws ?? []) as unknown as DrawRow[]).find(d => d.kind === 'official' && !d.voided_at);
  const missing = open && tab==='tickets' ? await svc.from('gift_vouchers').select('id,buyer_name,buyer_email,label,paid_at,product_code').in('status',['paid','redeemed']).gte('paid_at',c.starts_at).lt('paid_at',c.closes_at).order('paid_at').limit(1000) : null;
  const existingVoucherIds = new Set(tickets.map(t=>t.voucher_id).filter(Boolean));
  const candidates = (missing?.data??[]).filter(v=>!existingVoucherIds.has(v.id)&&ruleOf(v.product_code)>0);
  const who = (id: string) => { const t = byId.get(id); return t ? `${t.buyer_name} — ${t.code} — ${t.buyer_email_norm}` : id; };
  return (
    <main className="main"><div className="wrap">
      {nav}
      {contests.length > 1 && <p>{contests.map(x => <a key={x.id} href={`/admin/jeux-concours?id=${x.id}`} className={x.id === c.id ? 'btn' : 'btn ghost'} style={{ marginRight: 6 }}>{x.name}</a>)}</p>}
      <p className="muted"><b>{c.name}</b> · {ST[c.status]} · du {fmtDateTime(c.starts_at)} au {fmtDateTime(c.closes_at)} (heure de Paris){c.draw_at ? ` · tirage prévu le ${fmtDateTime(c.draw_at)}` : ''}</p>
      <nav className="tabs" aria-label="Jeu concours">{TABS.map(([k, l]) => <a key={k} href={href(k)} className={tab === k ? 'on' : ''}>{l}</a>)}</nav>

      {tab === 'apercu' && <>
        <div className="grid2">
          <div className="panel"><h3>Chiffres clés</h3><table><tbody>
            <tr><td>Participants distincts</td><td><b>{people.filter(p => p.valid > 0).length}</b></td></tr>
            <tr><td>Tickets valides</td><td><b>{valid.length}</b></td></tr>
            <tr><td>Tickets annulés</td><td>{tickets.length - valid.length}</td></tr>
            <tr><td>Achats participants</td><td>{new Set(valid.filter(t => t.voucher_id).map(t => t.voucher_id)).size}</td></tr>
            <tr><td>Participations gratuites</td><td>{valid.filter(t => t.source !== 'purchase').length}</td></tr>
            <tr><td>Chiffre d’affaires des cartes participantes</td><td>{euros([...new Map(valid.filter(t => t.voucher_id && t.gift_vouchers).map(t => [t.voucher_id, t.gift_vouchers!.amount_cents])).values()].reduce((a, b) => a + b, 0))}</td></tr>
            <tr><td>Prochain numéro</td><td>{c.code_prefix}-{String(c.next_number).padStart(4, '0')}</td></tr>
          </tbody></table></div>
          <div className="panel"><h3>Règle d’attribution</h3><p>1 cours = {ruleOf('single')} ticket · 3 cours = {ruleOf('technique')} tickets · 5 cours = {ruleOf('pack5')} tickets</p><p>Lot : <b>{c.prize_label}</b> · {c.winners_count} gagnant · {c.substitutes_count} suppléants</p>
            {c.frozen_hash && <p className="muted">Liste figée à la clôture : {c.frozen_count} tickets · empreinte {c.frozen_hash.slice(0, 16)}…</p>}
            <p>Exports : tickets{exp('tickets')} · participants{exp('participants')} · liste publique{exp('public')}</p></div>
        </div>
        <div className="panel"><h3>Journal d’audit (ajout seul)</h3>{(audit ?? []).length === 0 ? <p className="muted">Aucun événement.</p> : <table><tbody>{(audit ?? []).map(a => <tr key={a.id}><td>{fmtDateTime(a.at)}</td><td>{a.actor}</td><td>{a.action}</td><td className="muted">{JSON.stringify(a.detail).slice(0, 140)}</td></tr>)}</tbody></table>}</div>
      </>}

      {tab === 'participants' && <div className="panel scroll"><p>{people.length} personne(s) · exports{exp('participants')}</p>
        <table><thead><tr><th>Participant</th><th>Achats</th><th>Tickets</th><th>Montant</th><th>Numéros</th><th>Pièce jointe privée</th></tr></thead><tbody>
          {people.map(p => <tr key={p.email}><td><b>{p.name}</b><br /><span className="muted">{p.email}{p.phone ? ` · ${p.phone}` : ''}</span></td><td>{p.purchases}</td><td>{p.valid}{p.cancelled ? <span className="muted"> (+{p.cancelled} annulé{p.cancelled > 1 ? 's' : ''})</span> : null}</td><td>{euros(p.amount_cents)}</td><td className="muted">{p.codes.join(', ')}</td><td>{p.valid>0 && <a className="btn ghost" href={`/api/admin/contests/${c.id}/participant-pdf?ticket=${tickets.find(t=>t.buyer_email_norm===p.email&&t.status==='valid')?.id}`}>PDF des numéros</a>}</td></tr>)}
        </tbody></table></div>}

      {tab === 'tickets' && <>
        <div className="panel"><form method="get" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="tab" value="tickets" /><input name="q" defaultValue={sp.q ?? ''} placeholder="Numéro, nom ou e-mail" aria-label="Rechercher" /><button className="btn">Rechercher</button>{exp('tickets')}</form></div>
        {open && <div className="panel"><h3>Achats sans ticket — régularisation</h3><p className="muted">Vérifiez les achats réels. Ne sélectionnez ni vos propres bons ni les achats non éligibles. Aucun e-mail n’est envoyé automatiquement.</p>{missing?.error?<p>Recherche indisponible.</p>:candidates.length===0?<p>Aucun bon à régulariser trouvé.</p>:<table><thead><tr><th>Acheteur</th><th>Formule</th><th>Date</th><th>Tickets</th><th>Action</th></tr></thead><tbody>{candidates.map(v=><tr key={v.id}><td>{v.buyer_name}<br/><span className="muted">{v.buyer_email}</span></td><td>{v.label}</td><td>{fmtDateTime(v.paid_at)}</td><td>{ruleOf(v.product_code)}</td><td><form action={repairPurchaseTickets}><input type="hidden" name="id" value={c.id}/><input type="hidden" name="voucher" value={v.id}/><ConfirmButton message="Rattacher ces tickets à cet achat réel, sans envoyer de mail ?">Régulariser</ConfirmButton></form></td></tr>)}</tbody></table>}</div>}
        {open && <div className="panel"><h3>Participation gratuite (règlement, article 4.2)</h3><p className="muted">À saisir après réception de la demande par e-mail : une chance par adresse.</p>
          <form action={addFreeTicket} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input type="hidden" name="id" value={c.id} /><input name="name" required placeholder="Nom et prénom" /><input name="email" type="email" required placeholder="E-mail" /><input name="phone" placeholder="Téléphone (facultatif)" /><button className="btn">Ajouter</button></form></div>}
        <div className="panel scroll"><p>{shown.length} ticket(s)</p><table><thead><tr><th>Numéro</th><th>Participant</th><th>Origine</th><th>Statut</th><th>Date</th></tr></thead><tbody>
          {shown.slice(0, 500).map((t: TicketFull) => <tr key={t.id}><td><b>{t.code}</b></td><td>{t.buyer_name}<br /><span className="muted">{t.buyer_email_norm}</span></td><td>{t.source === 'purchase' ? (t.gift_vouchers?.label ?? 'Achat') : 'Participation gratuite'}</td><td>{t.status === 'valid' ? 'Valide' : <span className="muted">Annulé — {t.cancel_reason}</span>}</td><td>{fmtDateTime(t.created_at)}</td></tr>)}
        </tbody></table>{shown.length > 500 && <p className="muted">500 premiers affichés : utilisez la recherche ou l’export.</p>}</div>
      </>}

      {tab === 'tirage' && <>
        <div className="panel"><h3>État</h3><p>{ST[c.status]} · {valid.length} tickets valides · {new Set(valid.map(t => t.buyer_email_norm)).size} personnes</p>
          {open && <form action={closeContest}><input type="hidden" name="id" value={c.id} /><ConfirmButton message="Clôturer les participations ? La liste des tickets sera figée avant le tirage.">Clôturer les participations et figer la liste</ConfirmButton></form>}
          {open && <p className="muted">Le tirage officiel n’est possible qu’après clôture. Vous pouvez simuler à tout moment : une simulation n’a aucune valeur.</p>}</div>
        <div className="panel"><h3>Mode présentation</h3><p className="muted">Plein écran pour un tirage en direct (numéros seulement, aucune donnée personnelle affichée). Le serveur tire et enregistre ; l’animation ne décide de rien.</p><a className="btn" href={`/admin/jeux-concours/presentation?id=${c.id}`} target="_blank" rel="noopener">Ouvrir le mode présentation</a></div>
        <div className="panel"><h3>Simulation</h3><form action={runDraw}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="kind" value="simulation" /><button className="btn ghost">Lancer une simulation</button></form></div>
        {c.status === 'closed' && !official && <div className="panel"><h3>Tirage officiel</h3><p>Le tirage est effectué par le serveur (générateur aléatoire cryptographique), chaque ticket valide ayant la même probabilité. Il ne peut être effectué qu’une fois ; le résultat est enregistré avant d’être affiché.</p>
          <form action={runDraw} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="kind" value="official" /><input name="confirm" placeholder="Saisir TIRER" autoComplete="off" /><button className="btn">Effectuer le tirage officiel</button></form></div>}
        <div className="panel"><h3>Historique des tirages</h3>{((draws ?? []) as unknown as DrawRow[]).length === 0 ? <p className="muted">Aucun tirage.</p> : ((draws ?? []) as unknown as DrawRow[]).map(d => (
          <div key={d.id} style={{ borderTop: '1px solid #ddd', padding: '10px 0' }}>
            <p><b>{d.kind === 'official' ? 'Tirage officiel' : 'Simulation'}</b> · {fmtDateTime(d.created_at)} · {d.eligible_count} tickets éligibles · empreinte {d.eligible_hash.slice(0, 12)}… {d.voided_at ? <b>· ANNULÉ ({d.void_reason})</b> : d.validated_at ? <b>· VALIDÉ le {fmtDateTime(d.validated_at)}</b> : d.kind === 'official' ? '· à valider' : ''}</p>
            <ol>{[...d.contest_winners].sort((a, b) => a.rank - b.rank).map(w => <li key={w.rank}>{w.role === 'winner' ? 'Gagnant' : `Suppléant ${w.rank - c.winners_count}`} : {who(w.ticket_id)}
              {d.kind === 'official' && d.validated_at && !d.voided_at && <form action={notifyWinner} style={{ display: 'inline', marginLeft: 8 }}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="draw" value={d.id} /><input type="hidden" name="rank" value={w.rank} />{w.notified_at ? <><span className="muted">prévenu le {fmtDateTime(w.notified_at)} </span><input type="hidden" name="again" value="1" /><ConfirmButton className="btn ghost" message="Renvoyer l’e-mail ?">Renvoyer</ConfirmButton></> : <ConfirmButton className="btn" message="Envoyer l’e-mail d’information à cette personne ?">Prévenir par e-mail</ConfirmButton>}</form>}</li>)}</ol>
            <p><a className="btn ghost" href={`/api/admin/contests/${c.id}/pv?draw=${d.id}`}>Procès-verbal (PDF)</a></p>
            {d.kind === 'official' && !d.voided_at && !d.validated_at && <form action={validateDraw}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="draw" value={d.id} /><ConfirmButton className="btn" message="Valider ce tirage ? Le résultat devient définitif.">Valider le tirage</ConfirmButton></form>}
            {d.kind === 'official' && !d.voided_at && <form action={voidDraw} style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="draw" value={d.id} /><input name="reason" placeholder="Motif détaillé de l’annulation" style={{ minWidth: 260 }} /><ConfirmButton message="Annuler ce tirage ? L’annulation est conservée dans l’historique.">Annuler ce tirage</ConfirmButton></form>}
          </div>))}</div>
      </>}

      {tab === 'parametres' && <form action={saveContest} className="panel" style={{ display: 'grid', gap: 10, maxWidth: 640 }}>
        <input type="hidden" name="id" value={c.id} />
        {['closed', 'drawn'].includes(c.status) && <p className="muted">Concours clos : les dates, le nombre de gagnants et les règles d’attribution sont verrouillés.</p>}
        <label>Nom<input name="name" defaultValue={c.name} required /></label>
        <label>Lot<input name="prize_label" defaultValue={c.prize_label} required /></label>
        <label>Valeur du lot (€)<input name="prize_value" type="number" step="1" min="0" defaultValue={c.prize_value_cents != null ? c.prize_value_cents / 100 : ''} /></label>
        <label>Ouverture (heure de Paris)<input name="starts_at" type="datetime-local" defaultValue={paris(c.starts_at)} required /></label>
        <label>Clôture (heure de Paris)<input name="closes_at" type="datetime-local" defaultValue={paris(c.closes_at)} required /></label>
        <label>Date du tirage<input name="draw_at" type="datetime-local" defaultValue={c.draw_at ? paris(c.draw_at) : ''} /></label>
        <label>Gagnants<input name="winners_count" type="number" min="1" max="10" defaultValue={c.winners_count} /></label>
        <label>Suppléants<input name="substitutes_count" type="number" min="0" max="20" defaultValue={c.substitutes_count} /></label>
        <fieldset><legend>Tickets par formule (0 = formule non éligible)</legend>
          <label>1 cours<input name="r_single" type="number" min="0" max="100" defaultValue={ruleOf('single')} /></label>
          <label>3 cours<input name="r_technique" type="number" min="0" max="100" defaultValue={ruleOf('technique')} /></label>
          <label>5 cours<input name="r_pack5" type="number" min="0" max="100" defaultValue={ruleOf('pack5')} /></label></fieldset>
        <label><input type="checkbox" name="cancel_partial" defaultChecked={c.cancel_on_partial_refund} /> Un remboursement partiel annule les tickets de la carte (règlement : « remboursée »)</label>
        <label>Titre de l’e-mail<input name="email_title" defaultValue={c.email_title} maxLength={120} /></label>
        <label>Texte de l’e-mail<textarea name="email_text" defaultValue={c.email_text} maxLength={400} rows={3} /></label>
        <label>Description interne<textarea name="description" defaultValue={c.description ?? ''} maxLength={600} rows={2} /></label>
        <label>Conditions<textarea name="conditions" defaultValue={c.conditions ?? ''} maxLength={1000} rows={2} /></label>
        {!['closed', 'drawn'].includes(c.status) && <label>Statut<select name="status" defaultValue={c.status}><option value="draft">Brouillon</option><option value="scheduled">Programmé</option><option value="active">En cours</option><option value="archived">Archivé</option></select></label>}
        <button className="btn">Enregistrer</button>
      </form>}
    </div></main>
  );
}
