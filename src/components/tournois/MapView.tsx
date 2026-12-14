'use client';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { useEffect, useRef, useState } from 'react';
import { statusLabel } from '@/lib/tournaments/categories';
import { tournamentPath } from '@/lib/tournaments/share';
import type { Club, Filters, Result } from '@/lib/tournaments/types';
import { dateRange, timeLabel } from './format';
import { FRANCE_CENTER, TILE_ATTRIBUTION, TILE_MAX_ZOOM, TILE_URL } from './tiles';

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Carte Leaflet : un marqueur par club, regroupement des marqueurs proches, cercle du rayon de recherche, clic sur un club = ses prochains tournois. */
export default function MapView({ items, clubs, f }: { items: Result[]; clubs: Map<string, Club>; f: Pick<Filters, 'place' | 'radius' | 'france'> }) {
  const box = useRef<HTMLDivElement>(null); const state = useRef<{ L: typeof import('leaflet'); map: import('leaflet').Map; cluster: import('leaflet').MarkerClusterGroup; extra: import('leaflet').LayerGroup } | null>(null);
  const [ready, setReady] = useState(false); const [failed, setFailed] = useState(false);
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const L = (await import('leaflet')).default; await import('leaflet.markercluster'); if (dead || !box.current) return;
        const map = L.map(box.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView(FRANCE_CENTER, 6);
        L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19, maxNativeZoom: TILE_MAX_ZOOM + 1 }).addTo(map);
        const cluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 48 }).addTo(map); const extra = L.layerGroup().addTo(map);
        map.on('focus', () => map.scrollWheelZoom.enable()); map.on('blur', () => map.scrollWheelZoom.disable());
        state.current = { L, map, cluster, extra }; setReady(true);
      } catch { setFailed(true); }
    })();
    return () => { dead = true; state.current?.map.remove(); state.current = null; };
  }, []);
  useEffect(() => {
    const s = state.current; if (!ready || !s) return; const { L, map, cluster, extra } = s;
    cluster.clearLayers(); extra.clearLayers();
    const byClub = new Map<string, Result[]>(); for (const t of items) if (t.club_id) (byClub.get(t.club_id) ?? byClub.set(t.club_id, []).get(t.club_id)!).push(t);
    const pts: [number, number][] = [];
    for (const [id, list] of byClub) {
      const c = clubs.get(id); if (!c || c.latitude === null || c.longitude === null) continue; list.sort((a, b) => a.start_date.localeCompare(b.start_date));
      const lis = list.slice(0, 5).map(t => `<li><a href="${esc(tournamentPath(t, c))}"><b>${esc(t.category)}</b> ${esc(t.name.replace(/^\[DÉMO\]\s*/, ''))}</a><br>${esc(dateRange(t))}${timeLabel(t.start_time) ? ` · ${esc(timeLabel(t.start_time)!)}` : ''} — ${esc(statusLabel(t.registration_status))}</li>`).join('');
      const html = `<h4>${esc(c.name)}</h4><p style="margin:0 0 8px;opacity:.7">${esc([c.postal_code, c.city].filter(Boolean).join(' '))} · ${list.length} tournoi${list.length > 1 ? 's' : ''}</p><ul>${lis}</ul>${list.length > 5 ? `<p style="margin:6px 0 0">+ ${list.length - 5} autre${list.length - 5 > 1 ? 's' : ''}</p>` : ''}`;
      L.marker([c.latitude, c.longitude], { icon: L.divIcon({ className: '', html: `<div class="tn-pin" style="width:30px;height:30px">${list.length}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }), title: c.name, keyboard: true })
        .bindPopup(html, { maxWidth: 300 }).addTo(cluster); pts.push([c.latitude, c.longitude]);
    }
    const showCircle = !f.france && f.place;
    if (f.place) L.marker([f.place.lat, f.place.lon], { icon: L.divIcon({ className: '', html: '<div class="tn-me" style="width:16px;height:16px"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false }).addTo(extra);
    const circle = showCircle ? L.circle([f.place!.lat, f.place!.lon], { radius: f.radius * 1000, color: '#d9ff3f', weight: 2, fillColor: '#d9ff3f', fillOpacity: 0.07, interactive: false }).addTo(extra) : null;
    if (circle) map.fitBounds(circle.getBounds(), { padding: [20, 20] });
    else if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 11 });
    else if (f.place) map.setView([f.place.lat, f.place.lon], 9); else map.setView(FRANCE_CENTER, 6);
  }, [ready, items, clubs, f.place, f.radius, f.france]);
  if (failed) return <div className="tn-state"><h2>Carte indisponible</h2><p>Utilise la vue liste ou calendrier.</p></div>;
  return <div className="tn-mapbox"><div ref={box} style={{ height: '100%' }} role="application" aria-label="Carte des clubs et des tournois" /></div>;
}
