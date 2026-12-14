'use client';
import { useState } from 'react';
import { track } from '@/lib/track';
import { Star } from './TournamentCard';
import { useFavorites } from './useFavorites';

export default function DetailActions({ id, name, url, whatsapp, google, ics, registrationUrl, regLabel, demo }: { id: string; name: string; url: string; whatsapp: string; google: string; ics: string; registrationUrl: string | null; regLabel: string; demo: boolean }) {
  const fav = useFavorites(); const on = fav.has(id); const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt('Copie ce lien :', url); } };
  return (
    <div className="tn-box">
      <h2>Actions</h2>
      {registrationUrl && !demo ? <a className="tn-btn" href={registrationUrl} target="_blank" rel="noopener noreferrer nofollow" onClick={() => track('tournoi_inscription_clic', { page: 'fiche' })}>{regLabel} ↗</a> : <span className="tn-soon">{demo ? 'Inscription indisponible : tournoi fictif de démonstration.' : 'Le lien d’inscription n’a pas été communiqué : renseigne-toi auprès du club organisateur.'}</span>}
      <button type="button" className="tn-btn ghost" aria-pressed={on} onClick={() => fav.toggle(id)}><span style={{ width: 16, display: 'inline-block' }}><Star on={on} /></span>{on ? 'Dans mes favoris' : 'Ajouter aux favoris'}</button>
      <a className="tn-btn ghost" href={whatsapp} target="_blank" rel="noopener noreferrer">Partager sur WhatsApp</a>
      <button type="button" className="tn-btn ghost" onClick={copy} aria-live="polite">{copied ? 'Lien copié ✓' : 'Copier le lien'}</button>
      <a className="tn-btn ghost" href={google} target="_blank" rel="noopener noreferrer" aria-label={`Ajouter ${name} à Google Agenda`}>Ajouter à Google Agenda</a>
      <a className="tn-btn ghost" href={ics} download>Ajouter à Apple Calendrier (.ics)</a>
      <p className="tn-soon">Points FFT potentiels : calculateur officiel bientôt disponible.</p>
    </div>
  );
}
