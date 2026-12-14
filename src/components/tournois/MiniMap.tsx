'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { TILE_ATTRIBUTION, TILE_MAX_ZOOM, TILE_URL } from './tiles';

/** Petite carte de la fiche d'un tournoi : le club. */
export default function MiniMap({ lat, lon, label }: { lat: number; lon: number; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import('leaflet').Map | null = null; let dead = false;
    import('leaflet').then(m => {
      if (dead || !el.current) return; const L = m.default;
      map = L.map(el.current, { scrollWheelZoom: false }).setView([lat, lon], 14);
      L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19, maxNativeZoom: TILE_MAX_ZOOM + 1 }).addTo(map);
      L.marker([lat, lon], { icon: L.divIcon({ className: '', html: '<div class="tn-pin" style="width:26px;height:26px">●</div>', iconSize: [26, 26], iconAnchor: [13, 13] }), title: label }).addTo(map);
    }).catch(() => {});
    return () => { dead = true; map?.remove(); };
  }, [lat, lon, label]);
  return <div className="tn-mini"><div ref={el} style={{ height: '100%' }} role="img" aria-label={`Carte : ${label}`} /></div>;
}
