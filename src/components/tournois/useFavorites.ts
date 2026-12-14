'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';

const KEY = 'cpt:tournois:favoris:v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 500) : []; } catch { return []; } };
const write = (ids: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* stockage indisponible : les favoris restent en mémoire */ } };

/**
 * Favoris : stockage local pour un visiteur, synchronisés avec le compte joueur (table tournament_favorites, protégée par RLS) dès qu'il est connecté.
 * La clé publique « anon » + la session du joueur suffisent : aucune clé privée n'est utilisée dans le navigateur.
 */
export function useFavorites() {
  const [ids, setIds] = useState<string[]>([]); const [user, setUser] = useState<'unknown' | 'anon' | 'in'>('unknown'); const db = useRef<ReturnType<typeof browserClient> | null>(null);
  useEffect(() => {
    const local = read(); setIds(local);
    let live = true;
    (async () => {
      try {
        if (!process.env.NEXT_PUBLIC_SUPABASE_URL) { setUser('anon'); return; }
        db.current = browserClient(); const { data } = await db.current.auth.getUser();
        if (!live) return; if (!data.user) { setUser('anon'); return; }
        const { data: remote } = await db.current.from('tournament_favorites').select('tournament_id');
        const have = new Set((remote ?? []).map(r => r.tournament_id as string));
        const toPush = local.filter(id => UUID.test(id) && !have.has(id));
        await Promise.allSettled(toPush.map(id => db.current!.from('tournament_favorites').insert({ user_id: data.user!.id, tournament_id: id })));   // un tournoi dépublié est refusé par RLS : ignoré
        const merged = [...new Set([...local, ...have])]; write(merged); if (live) { setIds(merged); setUser('in'); }
      } catch { if (live) setUser('anon'); }
    })();
    return () => { live = false; };
  }, []);
  const toggle = useCallback((id: string) => {
    setIds(prev => {
      const on = prev.includes(id); const next = on ? prev.filter(x => x !== id) : [...prev, id]; write(next);
      if (user === 'in' && db.current && UUID.test(id)) {
        db.current.auth.getUser().then(({ data }) => { if (!data.user) return; return on ? db.current!.from('tournament_favorites').delete().eq('tournament_id', id) : db.current!.from('tournament_favorites').insert({ user_id: data.user.id, tournament_id: id }); }).catch(() => {});
      }
      return next;
    });
  }, [user]);
  return { ids, has: (id: string) => ids.includes(id), toggle, user };
}
