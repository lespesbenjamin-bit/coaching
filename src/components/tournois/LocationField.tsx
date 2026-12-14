'use client';
import { useEffect, useRef, useState } from 'react';
import { searchPlaces } from '@/lib/tournaments/geo';
import type { Filters, Place } from '@/lib/tournaments/types';

export default function LocationField({ f, set }: { f: Filters; set: (p: Partial<Filters>) => void }) {
  const [text, setText] = useState(f.place?.label ?? ''); const [sug, setSug] = useState<Place[]>([]); const [open, setOpen] = useState(false); const [msg, setMsg] = useState(''); const typing = useRef(false);
  useEffect(() => { if (!typing.current) setText(f.place?.label ?? ''); }, [f.place]);
  useEffect(() => {
    if (!typing.current) return; const q = text.trim(); if (q.length < 2) { setSug([]); return; }
    const ac = new AbortController(); const h = setTimeout(() => { searchPlaces(q, ac.signal).then(p => { setSug(p); setOpen(true); }).catch(() => {}); }, 250);
    return () => { clearTimeout(h); ac.abort(); };
  }, [text]);
  const pick = (p: Place) => { typing.current = false; setText(p.label); setOpen(false); setSug([]); setMsg(''); set({ place: p, france: false }); };
  const here = () => {
    setMsg(''); if (!navigator.geolocation) { setMsg('La géolocalisation n’est pas disponible sur cet appareil.'); return; }
    navigator.geolocation.getCurrentPosition(p => pick({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'Autour de moi' }),
      e => setMsg(e.code === 1 ? 'Localisation refusée : saisis une ville ou un code postal.' : 'Position introuvable : saisis une ville ou un code postal.'), { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  };
  return (
    <div className="tn-fg">
      <h3>Où ?</h3>
      <div className="tn-loc">
        <input className="tn-in" type="search" inputMode="search" autoComplete="off" placeholder="Ville ou code postal" aria-label="Ville ou code postal" role="combobox" aria-expanded={open && sug.length > 0} aria-controls="tn-sug"
          value={text} onChange={e => { typing.current = true; setText(e.target.value); if (!e.target.value) set({ place: null }); }} onFocus={() => sug.length && setOpen(true)} onBlur={() => setTimeout(() => { setOpen(false); typing.current = false; }, 150)} />
        {open && sug.length > 0 && <ul className="tn-sug" id="tn-sug" role="listbox">{sug.map(p => <li key={`${p.label}${p.lat}`} role="option" aria-selected="false"><button type="button" onMouseDown={e => e.preventDefault()} onClick={() => pick(p)}>{p.label}</button></li>)}</ul>}
      </div>
      <button type="button" className="tn-geo" onClick={here}>◎ Autour de moi</button>
      {msg && <p className="tn-msg" role="status">{msg}</p>}
      <div className="tn-radius"><span>Rayon de recherche</span><b>{f.france || !f.place ? 'France' : `${f.radius} km`}</b></div>
      <input className="tn-range" type="range" min={5} max={200} step={5} value={f.radius} disabled={f.france || !f.place} aria-label="Rayon de recherche en kilomètres" onChange={e => set({ radius: Number(e.target.value) })} />
      <label className="tn-check"><input type="checkbox" checked={f.france} onChange={e => set({ france: e.target.checked })} />Chercher partout en France</label>
    </div>
  );
}
