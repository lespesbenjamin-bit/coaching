/** Événement d'audience côté navigateur (sans effet si le traceur est absent ou désactivé). */
export function track(name: string, props?: Record<string, string | number | boolean>) {
  try { (window as unknown as { cptTrack?: (n: string, p?: unknown) => void }).cptTrack?.(name, props); } catch { /* ignoré */ }
}
