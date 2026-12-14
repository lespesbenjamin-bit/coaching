/** Fond de carte : Plan IGN (Géoplateforme), gratuit, sans clé, couverture France. Remplaçable par NEXT_PUBLIC_TILE_URL / NEXT_PUBLIC_TILE_ATTRIBUTION (MapTiler, Stadia…).
 *  Les tuiles de tile.openstreetmap.org ne sont PAS utilisées par défaut : leur politique d'usage interdit un trafic de production non encadré. */
export const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL
  || 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
export const TILE_ATTRIBUTION = process.env.NEXT_PUBLIC_TILE_ATTRIBUTION || 'Carte © <a href="https://www.ign.fr/" target="_blank" rel="noopener noreferrer">IGN</a> / Géoplateforme';
export const TILE_MAX_ZOOM = 18;
export const FRANCE_CENTER: [number, number] = [46.6, 2.4];
