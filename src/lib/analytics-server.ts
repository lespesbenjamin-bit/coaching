import 'server-only';
import { serviceClient } from '@/lib/supabase/admin';

/** Événement serveur (fiable, non bloquable) : `ref` unique → un rejeu du webhook ne compte jamais deux fois. */
export async function recordServerEvent(name: string, ref: string, props: Record<string, string | number>) {
  try { await serviceClient().from('site_events').insert({ vid: '00000000', kind: 'event', name, path: '/', device: 'other', props, srv: true, ref }); } catch { /* la mesure ne doit jamais gêner le paiement */ }
}
