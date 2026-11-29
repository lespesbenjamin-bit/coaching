import { NextResponse } from 'next/server';
import { serviceClient, isSupabaseConfigured } from '@/lib/supabase/admin';
import { isBot, sanitizeEvent } from '@/lib/analytics';

export const dynamic = 'force-dynamic';
/** Réception des événements d'audience. Aucun cookie, aucune IP ni User-Agent stockés (l'appareil est déduit puis le UA jeté). Réponse toujours 204. */
export async function POST(req: Request) {
  const done = new NextResponse(null, { status: 204 });
  if (!isSupabaseConfigured()) return done;
  const ua = req.headers.get('user-agent') ?? ''; if (isBot(ua)) return done;
  const raw = await req.text(); if (raw.length > 2048) return done;
  let body: unknown; try { body = JSON.parse(raw); } catch { return done; }
  const e = sanitizeEvent(body, ua); if (!e) return done;
  try { await serviceClient().from('site_events').insert(e); } catch { /* la mesure ne doit jamais gêner le site */ }
  return done;
}
