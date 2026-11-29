'use client';
import { useEffect } from 'react';
import { track } from '@/lib/track';
/** Envoie un événement une seule fois à l'affichage de la page (ex. paiement confirmé). */
export default function TrackOnce({ name, props }: { name: string; props?: Record<string, string | number | boolean> }) {
  useEffect(() => { try { const k = `cpt_once_${name}`; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch { /* ignoré */ } track(name, props); }, [name, props]);
  return null;
}
