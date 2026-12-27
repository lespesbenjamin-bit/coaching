'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { checkContestCode, type CheckResult } from './actions';

type Props = { count: number; publishedAt: string | null; drawAt: string | null };
const dateLabel = (iso: string) => new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));
const normalize = (s: string) => s.trim().toUpperCase().replace(/\s/g,'');
const messages: Record<CheckResult, {title:string; text:string; icon:string}> = {
  won: {title:'Félicitations !',text:'Ton numéro est gagnant ! Tu remportes 10 heures de coaching individuel. Benjamin contactera directement le titulaire du numéro par e-mail pour organiser la remise du lot.',icon:'🎉'},
  lost: {title:'Pas cette fois…',text:'Ton numéro était bien éligible, mais n’est pas le numéro gagnant. Merci d’avoir participé et à bientôt sur les pistes !',icon:'♡'},
  waiting: {title:'Encore un peu de patience',text:'Ton numéro est enregistré. Ton résultat sera disponible après validation du tirage officiel. Reviens sur cette page plus tard.',icon:'◷'},
  invalid: {title:'Numéro introuvable',text:'Vérifie le numéro de concours reçu dans ton e-mail, et non le code d’utilisation de ta carte cadeau. Si besoin, contacte Benjamin.',icon:'?'},
  unavailable: {title:'Vérification indisponible',text:'Le service ne peut pas vérifier ton résultat pour le moment. Réessaie dans quelques instants.',icon:'!'},
};
export default function ContestLive({ count, publishedAt, drawAt }: Props) {
  const router = useRouter();
  const [now,setNow] = useState<number|null>(null);
  const [input,setInput] = useState('');
  const [result,setResult] = useState<CheckResult|null>(null);
  const [checked,setChecked] = useState('');
  const [pending,setPending] = useState(false);
  const busy = useRef(false);
  const alive = useRef(true);
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(()=>{alive.current=true;setNow(Date.now());const clock=setInterval(()=>setNow(Date.now()),1000);const refresh=setInterval(()=>router.refresh(),15000);return()=>{alive.current=false;clearInterval(clock);clearInterval(refresh);};},[router]);
  useEffect(()=>{if(result) resultRef.current?.focus();},[result]);
  const check = async () => {
    if (busy.current) return;
    const code=normalize(input);
    if(!code) return;
    busy.current=true;setChecked(code);setResult(null);setPending(true);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const suspense=new Promise<void>(resolve=>setTimeout(resolve,reduced?0:2200));
    let outcome:CheckResult='unavailable';
    try {const [response]=await Promise.all([checkContestCode(code),suspense]);outcome=response;} catch {await suspense;}
    if(alive.current){setResult(outcome);setPending(false);}
    busy.current=false;
  };
  const seconds=now!==null&&drawAt?Math.max(0,Math.floor((new Date(drawAt).getTime()-now)/1000)):0;
  const future=!!drawAt&&now!==null&&seconds>0;
  const duration=[Math.floor(seconds/86400),Math.floor(seconds%86400/3600),Math.floor(seconds%3600/60),seconds%60];
  const msg=result ? messages[result] : null;
  return <section className="xmas-stage xmas-personal" id="mon-numero" aria-label="Découvre ton résultat">
    <p className="xmas-kicker">{publishedAt?'Résultats disponibles':'Le grand tirage'}</p>
    <h2>{publishedAt?'Ton numéro. Ton résultat.':'Le tirage est en attente'}</h2>
    {!publishedAt&&future&&drawAt&&<><p className="xmas-note">{dateLabel(drawAt)} (heure de Paris)</p><div className="xmas-countdown">{duration.map((v,i)=><div key={i}><strong>{String(v).padStart(2,'0')}</strong><span>{['Jours','Heures','Minutes','Secondes'][i]}</span></div>)}</div></>}
    <form className="xmas-checkform" onSubmit={e=>{e.preventDefault();void check();}}>
      <label htmlFor="xmas-code">Ton numéro de participation</label>
      <input id="xmas-code" placeholder="NOEL26-XXXX" value={input} maxLength={24} autoComplete="off" autoCapitalize="characters" spellCheck={false} required disabled={pending} onChange={e=>{setInput(e.target.value.toUpperCase());setResult(null);setChecked('');}}/>
      <button type="submit" className="xmas-cta" disabled={pending||!input.trim()}>{pending?'Vérification en cours…':'Découvrir mon résultat'}</button>
    </form>
    <div className={'xmas-reveal'+(pending?' xmas-reveal-loading':'')+(result==='won'?' xmas-reveal-won':'')} ref={resultRef} tabIndex={-1} role="status" aria-live="polite" aria-atomic="true">
      {pending?<><div className="xmas-gift" aria-hidden="true">🎁</div><strong>Le suspense…</strong><p>Vérification de ton numéro</p><div className="xmas-progress" aria-hidden="true"><span/></div></>:msg?<><div className="xmas-result-icon" aria-hidden="true">{msg.icon}</div><strong>{msg.title}</strong><p className="xmas-checked">{checked}</p><p>{msg.text}</p>{result==='won'&&<div className="xmas-confetti" aria-hidden="true">{Array.from({length:18},(_,i)=><i key={i} style={{left:(i*17%100)+'%',animationDelay:(i%6*.09)+'s',background:['#d9ff3f','#fff','#e8c77d'][i%3]}}/>)}</div>}</>:<><div className="xmas-gift" aria-hidden="true">🎁</div><strong>Le cadeau de Noël t’attend</strong><p>{publishedAt?'Saisis ton numéro pour découvrir si tu as gagné.':'Tu peux vérifier ton inscription dès maintenant.'}</p></>}
    </div>
    <p className="xmas-note">{count} numéros éligibles · {publishedAt?'Tirage officiel validé':'Résultat à venir'}</p>
    <p className="xmas-note">Plusieurs numéros ? Vérifie-les un à un. Utilise uniquement ton numéro de concours, jamais le code de ta carte cadeau.</p>
  </section>;
}
