'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type Props = { codes: string[]; winnerCodes: string[]; publishedAt: string | null; drawAt: string | null; closesAt: string };
const dateLabel = (iso: string) => new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));
const normalize = (s: string) => s.trim().toUpperCase().replace(/\s/g,'');

export default function ContestLive({ codes, winnerCodes, publishedAt, drawAt, closesAt }: Props) {
  const router = useRouter();
  const [now, setNow] = useState<number|null>(null);
  const [input, setInput] = useState('');
  const [checked, setChecked] = useState<string|null>(null);
  const [display, setDisplay] = useState('');
  const [rolling, setRolling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>|null>(null);
  const winner = winnerCodes[0] ?? '';
  const published = !!publishedAt && !!winner;
  useEffect(() => { setNow(Date.now()); const clock = setInterval(()=>setNow(Date.now()),1000); const refresh=setInterval(()=>router.refresh(),15000); return ()=>{clearInterval(clock);clearInterval(refresh);} }, [router]);
  useEffect(()=>()=>{if(timer.current) clearTimeout(timer.current)},[]);
  // Animation de présentation uniquement : le code final a déjà été validé côté serveur.
  const replay = () => {
    if (!published || rolling) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || codes.length < 2) {setDisplay(winner); return;}
    setRolling(true); let i=0;
    const step=()=>{if(i>=36){setDisplay(winner);setRolling(false);return;}setDisplay(codes[Math.floor(Math.random()*codes.length)]);i++;timer.current=setTimeout(step,45+Math.pow(i/36,4)*215);};
    step();
  };
  const seconds = now !== null && drawAt ? Math.max(0,Math.floor((new Date(drawAt).getTime()-now)/1000)) : 0;
  const future = !!drawAt && now!==null && seconds>0;
  const oldDate = !!drawAt && now!==null && new Date(drawAt).getTime()<=now;
  const duration = [Math.floor(seconds/86400),Math.floor(seconds%86400/3600),Math.floor(seconds%3600/60),seconds%60];
  const found=checked!==null && codes.includes(checked);
  return <>
    <div className="xmas-stage" aria-label="Suivi du tirage">
      <p className="xmas-kicker">{published?'Résultat officiel':'Le grand tirage'}</p>
      <h2>{published?'Félicitations !':future&&drawAt?dateLabel(drawAt):oldDate?'Résultat en attente de publication':'Date du tirage à confirmer'}</h2>
      <div className={'xmas-slot'+(rolling?' rolling':'')}><small>{published?'NUMÉRO GAGNANT':'NUMÉRO GAGNANT À VENIR'}</small><strong>{published?(display||winner):'NOEL26-••••'}</strong></div>
      {published ? <><p className="xmas-note">Résultat validé le {dateLabel(publishedAt!)}. Le gagnant sera contacté par e-mail.</p><button className="xmas-ghost" onClick={replay} disabled={rolling}>Rejouer l’animation</button></>:
        <>{future&&<div className="xmas-countdown">{duration.map((v,i)=><div key={i}><strong>{String(v).padStart(2,'0')}</strong><span>{['Jours','Heures','Minutes','Secondes'][i]}</span></div>)}</div>}
        <p className="xmas-note">{codes.length} numéros éligibles · {now!==null&&new Date(closesAt).getTime()<=now?'Participations terminées':'Concours en cours'}</p>
        <p className="xmas-note">{oldDate?'Le résultat sera affiché ici dès validation du tirage.':'La page se met à jour automatiquement.'}</p></>}
    </div>
    <section className="xmas-verify" id="mon-numero">
      <div><p className="xmas-kicker">Vérification</p><h2>Mon numéro de participation</h2><p>Retrouve les numéros dans l’e-mail de confirmation de ta carte cadeau. Saisis uniquement un numéro de concours NOEL26, jamais le code d’utilisation de ta carte.</p></div>
      <form onSubmit={e=>{e.preventDefault();setChecked(normalize(input))}}>
        <label htmlFor="xmas-code">Numéro de concours</label><div className="xmas-formline"><input id="xmas-code" placeholder="NOEL26-0001" maxLength={24} value={input} onChange={e=>{setInput(e.target.value);setChecked(null)}} required/><button className="xmas-cta" type="submit">Vérifier</button></div>
        {checked!==null&&<p role="status" className={found?'xmas-ok':'xmas-fail'}>{found?(published?(winnerCodes.includes(checked)?'Félicitations, ce numéro est gagnant ! Le titulaire sera contacté par e-mail.':'Ce numéro était éligible, mais n’a pas remporté le lot.'):'Ce numéro figure bien dans la liste des tickets éligibles.'):'Ce numéro ne figure pas dans les tickets éligibles. Vérifie ton e-mail de participation ou contacte Benjamin.'}</p>}
      </form>
      <details className="xmas-codes"><summary>Consulter les {codes.length} numéros éligibles (liste anonyme)</summary><div>{codes.map(code=><span key={code}>{code}</span>)}</div></details>
    </section>
  </>;
}
