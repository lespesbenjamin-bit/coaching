'use client';
import { useState } from 'react';

export default function CalendarSubscription({configured, bookmycoachConfigured}:{configured:boolean;bookmycoachConfigured:boolean}) {
  const [message,setMessage] = useState('');
  const [link,setLink] = useState('');
  const [busy,setBusy] = useState(false);
  async function getLink() {
    setBusy(true);setMessage('');
    try {
      const r=await fetch('/api/admin/calendar/subscription',{cache:'no-store'});
      if (!r.ok) throw new Error();
      const j=await r.json();
      const url=new URL(j.path,window.location.origin).href;
      setLink(url);
      try {await navigator.clipboard.writeText(url);setMessage('Lien copié. Ajoutez-le comme calendrier avec abonnement dans iCloud.');}
      catch {setMessage('Copiez le lien ci-dessous.');}
    } catch {setMessage('Impossible de récupérer le lien. Vérifiez la configuration ou reconnectez-vous.');}
    finally {setBusy(false);}
  }
  return <section className="panel" style={{padding:20,maxWidth:640,marginBottom:20}}>
    <h3>Synchronisation des agendas</h3>
    <p>BookMyCoach : {bookmycoachConfigured?'lien configuré (état vérifiable dans le planning)':'lien non configuré'}</p>
    <p>Calendrier iCloud : {configured?'abonnement disponible':'jeton privé à configurer dans Vercel'}</p>
    <p className="muted">Ce calendrier en lecture seule regroupe les réservations externes, les cours internes et les indisponibilités. Les horaires libres ne sont pas exportés.</p>
    <button className="btn" type="button" disabled={!configured||!bookmycoachConfigured||busy} onClick={getLink}>{busy?'Chargement…':'Copier le lien iCloud'}</button>
    {message&&<p role="status">{message}</p>}
    {link&&<label style={{display:'block',marginTop:8}}>Lien privé à ne pas partager<input type="text" readOnly value={link} onFocus={e=>e.currentTarget.select()} style={{width:'100%'}} /></label>}
  </section>;
}
