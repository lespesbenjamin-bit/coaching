'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { presentDraw } from './actions';

type W = { rank: number; role: 'winner' | 'substitute'; code: string; label: string };
type Props = { contestId: string; name: string; prize: string; status: string; eligible: number; sample: string[]; existing: W[] | null; winnersCount: number };
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Presentation({ contestId, name, prize, status, eligible, sample, existing, winnersCount }: Props) {
  const [mode, setMode] = useState<'official' | 'simulation'>(existing || status !== 'closed' ? 'simulation' : 'official');
  const [result, setResult] = useState<W[] | null>(existing); const [shown, setShown] = useState(0);
  const [display, setDisplay] = useState('—'); const [rolling, setRolling] = useState(false); const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState(''); const [names, setNames] = useState(false); const [count, setCount] = useState<number | null>(null);
  const [recordedOfficial, setRecordedOfficial] = useState(!!existing); const [resultKind, setResultKind] = useState<'official' | 'simulation' | null>(existing ? 'official' : null); const [pending, start] = useTransition(); const root = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const reveal = (target: string, after: () => void) => {                  // l'animation n'affiche qu'un résultat DÉJÀ enregistré par le serveur
    if (reduced() || sample.length < 2) { setDisplay(target); after(); return; }
    setRolling(true); let i = 0; const total = 38;
    const tick = () => { i++; if (i >= total) { setDisplay(target); setRolling(false); after(); return; } setDisplay(sample[Math.floor(Math.random() * sample.length)]); timer.current = setTimeout(tick, 45 + i * i * 0.2); };
    tick();
  };
  const next = () => { if (!result || rolling || shown >= result.length) return; reveal(result[shown].code, () => setShown(s => s + 1)); };
  const launch = () => {
    setErr(''); setConfirm(false); setResult(null); setResultKind(null); setShown(0); setDisplay('—');
    let n = 3; setCount(n);
    const cd = () => { n--; if (n > 0) { setCount(n); timer.current = setTimeout(cd, 900); } else { setCount(null);
      start(async () => { const r = await presentDraw(contestId, mode); if (!r.ok) { setErr(r.error); return; } if (mode === 'official') setRecordedOfficial(true); setResult(r.result.winners); setResultKind(mode); }); } };
    timer.current = setTimeout(cd, 900);
  };
  useEffect(() => { if (result && shown === 0 && !existing) next(); /* premier numéro dès l'enregistrement */ }, [result]); // eslint-disable-line react-hooks/exhaustive-deps
  const fs = () => { if (document.fullscreenElement) document.exitFullscreen(); else root.current?.requestFullscreen?.(); };
  const canOfficial = status === 'closed' && !recordedOfficial; const sim = (resultKind ?? mode) === 'simulation';

  return (
    <main className={`pres${sim ? ' is-sim' : ''}`} ref={root}>
      <div className="pres-bar"><a href={`/admin/jeux-concours?id=${contestId}&tab=tirage`}>← Retour à l’administration</a><button onClick={fs}>Plein écran</button></div>
      {sim && <div className="pres-sim" role="status">SIMULATION — SANS VALEUR OFFICIELLE</div>}
      <p className="pres-eyebrow">Tirage au sort</p><h1>{name}</h1><p className="pres-prize">Lot : {prize}</p>
      <p className="pres-meta">{eligible} ticket{eligible > 1 ? 's' : ''} en jeu</p>
      <div className={`pres-slot${rolling ? ' is-rolling' : ''}`} aria-live="polite" aria-atomic="true">{count != null ? count : display}</div>
      {err && <p className="pres-err" role="alert">{err}</p>}
      {result && shown > 0 && <ol className="pres-results">{result.slice(0, shown).map(w => <li key={w.rank} className={w.role}><span>{w.role === 'winner' ? 'Gagnant' : `Remplaçant ${w.rank - winnersCount}`}</span><b>{w.code}</b>{names && <em>{w.label}</em>}</li>)}</ol>}
      <div className="pres-actions">
        {!result && !pending && count == null && <>
          {canOfficial && <div className="pres-mode"><button className={mode === 'official' ? 'on' : ''} onClick={() => setMode('official')}>Tirage officiel</button><button className={mode === 'simulation' ? 'on' : ''} onClick={() => setMode('simulation')}>Simulation</button></div>}
          {!confirm && <button className="pres-go" onClick={() => (mode === 'official' ? setConfirm(true) : launch())} disabled={!eligible}>{mode === 'official' ? 'Lancer le tirage officiel' : 'Lancer une simulation'}</button>}
          {confirm && <div className="pres-confirm"><p>Le tirage officiel est unique et enregistré définitivement. Confirmer ?</p><button className="pres-go" onClick={launch}>Oui, tirer au sort</button> <button onClick={() => setConfirm(false)}>Annuler</button></div>}
          {!canOfficial && !recordedOfficial && <p className="pres-hint">Tirage officiel indisponible : clôturez d’abord les participations dans l’administration.</p>}
        </>}
        {pending && <p className="pres-hint">Tirage en cours côté serveur…</p>}
        {result && shown < result.length && <button className="pres-go" onClick={next} disabled={rolling}>{shown === 0 ? 'Révéler le gagnant' : 'Révéler le remplaçant suivant'}</button>}
        {result && shown >= result.length && <><p className="pres-hint">{sim ? 'Fin de la simulation.' : 'Résultat officiel enregistré par le serveur. Validez-le dans l’administration.'}</p>
          <button onClick={() => setNames(n => !n)}>{names ? 'Masquer les prénoms' : 'Afficher prénom + initiale'}</button> {resultKind === 'official' && <button onClick={() => { setShown(0); setDisplay('—'); }}>Rejouer l’animation</button>}</>}
        {existing && !result && null}
      </div>
    </main>
  );
}
