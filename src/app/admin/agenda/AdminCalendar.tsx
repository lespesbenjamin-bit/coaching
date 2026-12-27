'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CalendarSync, ExternalCourse } from '@/lib/bookmycoach';
import type { HistoricalCourse } from '@/lib/finance-history-calendar';
import type { CalEvent } from '@/components/WeekGrid';
import MobilePlanning, { type MobileEvent } from './MobilePlanning';
import { calendarEntry } from '@/lib/finance-agenda';
import CoachWeekGrid, { type CoachEvent } from './CoachWeekGrid';
import { dayKey, formatDay, formatTime, euros, parisToUtcIso } from '@/lib/dates';

type S = { id: string; startsAt: string; endsAt: string; status: string; capacity: number; mode: string; secured: boolean; visibility: string; title: string; course: string; price: number; groupId: string | null; taken: number; booked?: number; pending: number };
const addDays = (key: string, n: number) => { const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mondayOf = (key: string) => addDays(key, -((new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7));
const DEFAULT_CAP: Record<string, number> = { individuel: 1, duo: 2, collectif: 4 };
type U = { id: string; startsAt: string; endsAt: string; reason: string | null };
const WD = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function tone(s: S): CalEvent['tone'] {
  if (s.status === 'suspended' || s.status === 'blocked') return 'muted';
  if (s.groupId) return 'group';
  if (s.taken >= s.capacity) return 'full';
  if (s.pending > 0) return 'pending';
  return 'open';
}

export default function AdminCalendar() {
  const [view, setView] = useState<'week' | 'month'>('week');
  const [anchor, setAnchor] = useState(() => dayKey(new Date().toISOString()));
  const [sessions, setSessions] = useState<S[]>([]);
  const latestLoad = useRef(0);
  const [external, setExternal] = useState<CalendarSync>({status:'unconfigured',events:[]});
  const [historical,setHistorical]=useState<HistoricalCourse[]>([]);
  const [historyUnavailable,setHistoryUnavailable]=useState(false);
  const [selectedHistory,setSelectedHistory]=useState<HistoricalCourse|null>(null);
  const [selectedExternal,setSelectedExternal] = useState<ExternalCourse|null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadedRange, setLoadedRange] = useState('');
  const [sel, setSel] = useState<S | null>(null);
  const [unavs, setUnavs] = useState<U[]>([]);
  const [selU, setSelU] = useState<U | null>(null);
  const [kind, setKind] = useState<'slot' | 'unavail'>('slot');
  const [allDay, setAllDay] = useState(false);
  const [warn, setWarn] = useState<{ count: number; booked: number } | null>(null);
  const [create, setCreate] = useState<{ date: string; time: string } | null>(null);
  const [course, setCourse] = useState('individuel');
  const [busy, setBusy] = useState(false); const [formErr, setFormErr] = useState('');

  const weekStart = mondayOf(anchor); const monthFirst = anchor.slice(0, 7) + '-01';
  const range = view === 'week' ? [weekStart, addDays(weekStart, 6)] : [addDays(mondayOf(monthFirst), 0), addDays(mondayOf(monthFirst), 41)];
  const load = useCallback(async (signal?: AbortSignal) => {
    const requestId = ++latestLoad.current;
    setLoading(true); setErr('');
    try {
      const r = await fetch(`/api/admin/calendar?from=${range[0]}&to=${range[1]}`, { cache: 'no-store', signal });
      if (!r.ok) throw new Error('Impossible de charger le calendrier.');
      const j = await r.json();
      if (signal?.aborted || requestId !== latestLoad.current) return;
      setHistorical(j.historical??[]);setHistoryUnavailable(!!j.historyUnavailable);setExternal(j.bookmycoach ?? {status:'unconfigured',events:[]}); setSessions(j.sessions); setUnavs(j.unavailabilities ?? []); setLoadedRange(range.join('/'));
    } catch (e) { if (!signal?.aborted && requestId === latestLoad.current) setErr('Impossible de charger le calendrier.'); }
    finally { if (!signal?.aborted && requestId === latestLoad.current) setLoading(false); }
  }, [range[0], range[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const controller = new AbortController();
    const refreshVisible = () => { if (!document.hidden) load(controller.signal); };
    load(controller.signal);
    const timer = setInterval(refreshVisible, 300000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      clearInterval(timer); controller.abort(); latestLoad.current++;
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [load]);


  const shift = (n: number) => view === 'week' ? setAnchor(addDays(anchor, 7 * n)) : setAnchor(addDays(monthFirst, n > 0 ? 32 : -1).slice(0, 8) + '01');
  const uEvents: CalEvent[] = unavs.flatMap(u => {
    // une indisponibilité sur plusieurs jours est découpée par jour pour la grille
    const out: CalEvent[] = []; let d = dayKey(u.startsAt); const last = dayKey(new Date(new Date(u.endsAt).getTime() - 1).toISOString());
    for (let i = 0; i < 60 && d <= last; i++, d = addDays(d, 1)) {
      const st = i === 0 ? u.startsAt : parisToUtcIso(d, '00:00'); const en = d === last ? u.endsAt : parisToUtcIso(addDays(d, 1), '00:00');
      out.push({ id: `u:${u.id}:${d}`, startsAt: st, endsAt: en, title: 'Indisponible', sub: u.reason ?? undefined, tone: 'muted' });
    }
    return out;
  });
  const externalEvents: CoachEvent[] = external.events.map(e=>({...e,tone:'full',source:'bookmycoach',sub:'BookMyCoach · confirmé'}));
  const events: CoachEvent[] = [...uEvents,...externalEvents,...historical.map(h=>({...h,tone:'full' as const,source:'history' as const,sub:h.category==='tournoi'?'Tournoi · '+(h.status==='acquis'?'réalisé':'planifié'):'Historique · réalisé'})), ...sessions.map(s => ({ id: s.id, startsAt: s.startsAt, endsAt: s.endsAt, title: s.title, sub: `${s.taken}/${s.capacity}${s.pending ? ` · ${s.pending} à valider` : ''}`, tone: tone(s), kind:s.course, taken:s.taken, capacity:s.capacity, pending:s.pending }))];
  const byDay = sessions.reduce<Record<string, S[]>>((a, s) => { (a[dayKey(s.startsAt)] ??= []).push(s); return a; }, {});
  const cells = Array.from({ length: 42 }, (_, i) => addDays(mondayOf(monthFirst), i));

  async function submitUnavail(f: FormData, force: boolean) {
    setBusy(true); setFormErr('');
    const r = await fetch('/api/admin/unavailability', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      startDate: f.get('sdate'), startTime: f.get('stime') || '00:00', endDate: f.get('edate'), endTime: f.get('etime') || '00:00', allDay: f.get('allday') === 'on', reason: f.get('reason') || undefined, force }) });
    const j = await r.json(); setBusy(false);
    if (r.status === 409 && j.error === 'conflict') { setWarn({ count: j.count, booked: j.booked }); return; }
    if (!r.ok) { setFormErr(j.error ?? 'Erreur'); return; }
    setCreate(null); setWarn(null); load();
  }
  async function removeUnavail(id: string) {
    if (!confirm('Supprimer cette indisponibilité ?')) return;
    await fetch(`/api/admin/unavailability?id=${id}`, { method: 'DELETE' }); setSelU(null); load();
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    if (kind === 'unavail') { const force = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('data-force') === '1'; return submitUnavail(f, force); }
    setBusy(true); setFormErr('');
    const price = String(f.get('price') ?? '').trim();
    const r = await fetch('/api/admin/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      courseCode: f.get('course'), date: f.get('date'), time: f.get('time'), durationMin: Number(f.get('duration')), bookingMode: f.get('mode'),
      courtSecured: f.get('secured') === 'on', capacity: Number(f.get('capacity')), priceCents: price ? Math.round(Number(price.replace(',', '.')) * 100) : undefined, weeks: Number(f.get('weeks')) }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) { setFormErr(j.error ?? 'Erreur'); return; }
    setCreate(null); load();
  }

  const ready = !loading && !err && loadedRange === range.join('/');
  const shown = sessions.filter(s => dayKey(s.startsAt) >= range[0] && dayKey(s.startsAt) <= range[1]);
  const externalCount = external.events.filter(e=>dayKey(e.startsAt)>=range[0]&&dayKey(e.startsAt)<=range[1]).length;
  const conflicts = external.events.filter(e=>shown.some(s=>s.startsAt<e.endsAt&&s.endsAt>e.startsAt&&s.status!=='blocked'&&s.status!=='suspended'));
  const openCreate = () => { setCourse('individuel'); setKind('slot'); setAllDay(false); setWarn(null); setFormErr(''); setCreate({date:anchor,time:'09:00'}); };
  const onEvent = (e: CoachEvent) => { if(e.source==='history')setSelectedHistory(historical.find(x=>x.id===e.id)??null); else if(e.source==='bookmycoach')setSelectedExternal(external.events.find(x=>x.id===e.id)??null); else if (e.id.startsWith('u:')) setSelU(unavs.find(u => u.id === e.id.split(':')[1]) ?? null); else setSel(sessions.find(s => s.id === e.id) ?? null); };
  const onEmpty = (date:string,time:string) => { setCourse('individuel'); setKind('slot'); setAllDay(false); setWarn(null); setFormErr(''); setCreate({ date, time }); };
  const now=new Date().toISOString();
  const mobileEvents:MobileEvent[]=events.map(e=>{
    const past=e.endsAt<=now;
    if(e.source==='history'){const h=historical.find(x=>x.id===e.id);return {...e,past,booked:true,category:h?.category,revenue:h?.revenue};}
    if(e.source==='bookmycoach'){const course=external.events.find(x=>x.id===e.id);const overlap=sessions.some(s=>(s.booked??0)>0&&s.startsAt<e.endsAt&&s.endsAt>e.startsAt);return {...e,past,booked:!overlap,revenue:overlap||!course?undefined:calendarEntry({...course,source:'bookmycoach'},now)?.revenue_cents};}
    const s=sessions.find(x=>x.id===e.id);const n=s?.booked??0;
    return {...e,past,booked:n>0&&e.tone!=='muted',sub:s?(Math.max(s.taken,n)+'/'+s.capacity+' inscrits'+(s.pending?' · '+s.pending+' à valider':'')):e.sub,revenue:s&&n>0&&e.tone!=='muted'?s.price*n:undefined};
  });
  return (
    <div className="coach-calendar">
      <MobilePlanning anchor={anchor} weekStart={weekStart} view={view} setView={setView} setAnchor={setAnchor} events={mobileEvents} ready={ready} err={err} sync={external.status} syncCount={externalCount} refresh={()=>load()} onEvent={onEvent} onEmpty={onEmpty}/>
      <div className="agenda-desktop">
      <div className="panel" style={{marginBottom:14,display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}>
        <strong>BookMyCoach</strong><span className="muted">{!ready?'Synchronisation…':external.status==='ok'?externalCount+' cours confirmés · synchronisé'+(external.updatedAt?' à '+formatTime(external.updatedAt):''):external.status==='partial'?'Synchronisation partielle : certains événements ne sont pas pris en charge':external.status==='error'?'Synchronisation indisponible : ne pas considérer ces horaires comme libres':'Connexion à configurer dans Vercel'}</span><button className="btn ghost" onClick={()=>load()}>Actualiser</button>
      </div>
      {ready&&historyUnavailable&&<div className="notice warn">Historique financier incomplet ou indisponible.</div>}
      {ready&&conflicts.length>0&&<div className="notice warn">{conflicts.length} cours BookMyCoach chevauche(nt) un créneau interne. Vérifiez les disponibilités dans les deux outils.</div>}
      <div className="agenda-kpis">
        {[[shown.length,'Créneaux planifiés'],[shown.filter(s=>tone(s)==='open').length,'Créneaux disponibles'],[shown.filter(s=>s.groupId).length,'Séances de groupe'],[shown.reduce((n,s)=>n+s.pending,0),'Demandes à valider']].map(([n,label])=><div className="panel" key={label}><small>{label}</small><strong>{ready ? n : '—'}</strong></div>)}
      </div>
      <div className="bar agenda-toolbar">
        <div className="row-actions"><button className="btn ghost" onClick={() => shift(-1)} aria-label="Précédent">←</button>
          <button className="btn ghost" onClick={() => setAnchor(dayKey(new Date().toISOString()))}>Aujourd’hui</button>
          <button className="btn ghost" onClick={() => shift(1)} aria-label="Suivant">→</button></div>
        <b className="cap">{view === 'week' ? `Semaine du ${formatDay(`${weekStart}T12:00:00Z`)}` : new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${monthFirst}T12:00:00Z`))}</b>
        <div className="agenda-toolbar-end"><div className="seg"><button className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>Semaine</button><button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>Mois</button></div><button className="btn" onClick={openCreate}>＋ Créer</button></div>
      </div>
      <div className="agenda-legend">{[['open','Disponible'],['pending','À valider'],['full','Complet'],['group','Groupe'],['muted','Indisponible'],['external','BookMyCoach'],['history','Historique réalisé']].map(([tone,label])=><span key={tone}><i className={tone}/>{label}</span>)}</div>
      <p className="muted" style={{ margin: '0 0 8px' }}>{view === 'week' ? 'Cliquez sur une zone vide pour créer un créneau ou une indisponibilité, ou sur un élément pour le gérer.' : 'Cliquez sur un jour pour l’ouvrir en vue semaine.'}</p>
      {err && <div className="notice bad">{err} <button className="btn ghost" onClick={() => load()}>Réessayer</button></div>}
      {!ready && !err && <div className="panel empty" role="status">Chargement du planning…</div>}

      {ready && (view === 'week' ? <CoachWeekGrid weekStart={weekStart} events={events} onEvent={e => { if(e.source==='history')setSelectedHistory(historical.find(x=>x.id===e.id)??null); else if(e.source==='bookmycoach')setSelectedExternal(external.events.find(x=>x.id===e.id)??null); else if (e.id.startsWith('u:')) setSelU(unavs.find(u => u.id === e.id.split(':')[1]) ?? null); else setSel(sessions.find(s => s.id === e.id) ?? null); }} onEmpty={(date, time) => { setCourse('individuel'); setKind('slot'); setAllDay(false); setWarn(null); setFormErr(''); setCreate({ date, time }); }} /> : (
        <div className="month">
          {WD.map(w => <div key={w} className="h">{w}</div>)}
          {cells.map(d => { const l = byDay[d] ?? []; const other = d.slice(0, 7) !== monthFirst.slice(0, 7); return (
            <button key={d} className="cell" style={other ? { opacity: .45 } : undefined} onClick={() => { setAnchor(d); setView('week'); }}>
              <b>{+d.slice(8)}</b>{historical.filter(e=>dayKey(e.startsAt)===d).length>0&&<em>{historical.filter(e=>dayKey(e.startsAt)===d).length} réalisés</em>}{external.events.filter(e=>dayKey(e.startsAt)===d).length>0&&<em style={{color:'#6d28d9'}}>{external.events.filter(e=>dayKey(e.startsAt)===d).length} BookMyCoach</em>}{l.length > 0 && <em>{l.length} créneau{l.length > 1 ? 'x' : ''}{l.some(s => s.pending) ? ' • à valider' : ''}</em>}{unavs.some(u => dayKey(u.startsAt) <= d && d <= dayKey(new Date(new Date(u.endsAt).getTime() - 1).toISOString())) && <em style={{ color: 'var(--bad)' }}>Indisponible</em>}
            </button>); })}
        </div>))}

      </div>
      {ready&&historyUnavailable&&<div className="mp-warning notice warn">Historique financier incomplet ou indisponible.</div>}
      {ready&&conflicts.length>0&&<div className="mp-warning notice warn">{conflicts.length} chevauchement(s) BookMyCoach : vérifiez les deux outils.</div>}
      {selectedHistory&&<div className="modal-bg" onClick={()=>setSelectedHistory(null)}><div className="modal" onClick={e=>e.stopPropagation()}><h2>{selectedHistory.title}</h2><p>{formatDay(selectedHistory.startsAt)} · {formatTime(selectedHistory.startsAt)}–{formatTime(selectedHistory.endsAt)}</p><p>CA : {euros(selectedHistory.revenue)} · Redevance : {euros(selectedHistory.fee)}</p><p className="muted">{selectedHistory.category==='tournoi'?'Tournoi : modification dans Finances → Tournois.':'Historique financier en lecture seule. Modification dans le journal financier.'}</p><button className="btn ghost" onClick={()=>setSelectedHistory(null)}>Fermer</button></div></div>}
      {selectedExternal&&<div className="modal-bg" onClick={()=>setSelectedExternal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><h2>{selectedExternal.title}</h2><p>{formatDay(selectedExternal.startsAt)} · {formatTime(selectedExternal.startsAt)}–{formatTime(selectedExternal.endsAt)}</p><p className="muted">Cours confirmé importé de BookMyCoach. Modification et annulation dans BookMyCoach uniquement. Aucun crédit de pack décompté.</p><button className="btn ghost" onClick={()=>setSelectedExternal(null)}>Fermer</button></div></div>}
      {sel && (
        <div className="modal-bg" onClick={() => setSel(null)}><div className="modal" onClick={e => e.stopPropagation()}>
          <h2 style={{ marginBottom: 6 }}>{sel.title}</h2>
          <p className="muted"><span className="cap">{formatDay(sel.startsAt)}</span> · {formatTime(sel.startsAt)}–{formatTime(sel.endsAt)}</p>
          <p>{sel.taken}/{sel.capacity} inscrit(s){sel.pending > 0 && <> · <b>{sel.pending} demande(s) à valider</b></>}<br />
            {euros(sel.price)}/pers. · {sel.mode === 'auto' && sel.secured ? 'Confirmation automatique' : 'Sur validation'}{sel.groupId ? ' · Séance de groupe' : ''}{sel.visibility === 'group_only' ? ' (privée)' : ''}</p>
          <div className="row-actions" style={{ marginTop: 12 }}>
            <a className="btn" href={`/admin/seances/${sel.id}`}>Participants et présences</a>
            <button className="btn ghost" onClick={() => setSel(null)}>Fermer</button></div>
        </div></div>)}

      {selU && (
        <div className="modal-bg" onClick={() => setSelU(null)}><div className="modal" onClick={e => e.stopPropagation()}>
          <h2 style={{ marginBottom: 6 }}>Indisponibilité</h2>
          <p className="muted"><span className="cap">{formatDay(selU.startsAt)}</span> {formatTime(selU.startsAt)} → <span className="cap">{formatDay(selU.endsAt)}</span> {formatTime(selU.endsAt)}</p>
          {selU.reason && <p>{selU.reason}</p>}
          <div className="row-actions" style={{ marginTop: 12 }}><button className="btn danger" onClick={() => removeUnavail(selU.id)}>Supprimer</button><button className="btn ghost" onClick={() => setSelU(null)}>Fermer</button></div>
        </div></div>)}

      {create && (
        <div className="modal-bg" onClick={() => setCreate(null)}><div className="modal" onClick={e => e.stopPropagation()}>
          <form className="form" onSubmit={submit}>
            <div className="seg full"><button type="button" className={kind === 'slot' ? 'on' : ''} onClick={() => { setKind('slot'); setWarn(null); }}>Créneau</button><button type="button" className={kind === 'unavail' ? 'on' : ''} onClick={() => setKind('unavail')}>Indisponibilité</button></div>
            {kind === 'unavail' ? <>
              <label>Du<input name="sdate" type="date" defaultValue={create.date} required /></label>
              <label>Heure de début<input name="stime" type="time" step={900} defaultValue={create.time} disabled={allDay} /></label>
              <label>Au<input name="edate" type="date" defaultValue={create.date} required /></label>
              <label>Heure de fin<input name="etime" type="time" step={900} defaultValue={String(Math.min(23, +create.time.slice(0, 2) + 1)).padStart(2, '0') + create.time.slice(2)} disabled={allDay} /></label>
              <label className="full" style={{ display: 'flex', gap: 8 }}><input type="checkbox" name="allday" checked={allDay} onChange={e => setAllDay(e.target.checked)} style={{ width: 'auto' }} />Journée(s) entière(s)</label>
              <label className="full">Motif (visible par vous seul)<input name="reason" maxLength={120} placeholder="Vacances, tournoi, rendez-vous…" /></label>
              {warn && <div className="notice warn full">{warn.count} séance(s) déjà planifiée(s) sur cette plage{warn.booked > 0 ? `, dont ${warn.booked} avec des inscrits` : ''}. Elles ne seront <b>pas annulées</b> : gérez-les depuis l’agenda. Les créneaux libres concernés disparaîtront de la réservation.</div>}
              {formErr && <div className="notice bad full">{formErr}</div>}
              <div className="full row-actions">{warn ? <button className="btn" data-force="1" disabled={busy}>Créer quand même</button> : <button className="btn" disabled={busy}>{busy ? '…' : 'Ajouter l’indisponibilité'}</button>}<button type="button" className="btn ghost" onClick={() => setCreate(null)}>Annuler</button></div>
            </> : <>
            <label>Cours<select name="course" value={course} onChange={e => setCourse(e.target.value)}><option value="individuel">Individuel</option><option value="duo">Duo</option><option value="collectif">Collectif</option></select></label>
            <label>Date<input name="date" type="date" defaultValue={create.date} required /></label>
            <label>Heure (Paris)<input name="time" type="time" step={900} defaultValue={create.time} required /></label>
            <label>Durée (min)<input name="duration" type="number" min={15} max={240} step={5} defaultValue={course === 'collectif' ? 90 : 60} key={`d${course}`} required /></label>
            <label>Places max<input name="capacity" type="number" min={1} max={12} defaultValue={DEFAULT_CAP[course]} key={`c${course}`} required /></label>
            <label>Tarif/pers. € (vide = tarif du cours)<input name="price" inputMode="decimal" /></label>
            <label>Mode<select name="mode"><option value="manual">Sur validation</option><option value="auto">Confirmation automatique</option></select></label>
            <label>Répéter chaque semaine pendant<select name="weeks" defaultValue={1}>{[1, 2, 4, 8, 12, 26].map(n => <option key={n} value={n}>{n} semaine{n > 1 ? 's' : ''}</option>)}</select></label>
            <label className="full" style={{ display: 'flex', gap: 8 }}><input type="checkbox" name="secured" style={{ width: 'auto' }} />Terrain déjà réservé et sécurisé (requis pour la confirmation automatique)</label>
            {formErr && <div className="notice bad full">{formErr}</div>}
            <div className="full row-actions"><button className="btn" disabled={busy}>{busy ? '…' : 'Créer'}</button><button type="button" className="btn ghost" onClick={() => setCreate(null)}>Annuler</button></div>
            </>}
          </form>
        </div></div>)}
    </div>
  );
}
