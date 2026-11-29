'use server';
import { z } from 'zod';
import { guard } from '@/lib/backoffice';
import { performDraw, type DrawResult } from '@/lib/contests-draw';

/** Le serveur tire, enregistre, puis renvoie le résultat officiel : le navigateur ne choisit rien. */
export async function presentDraw(contestId: string, kind: 'simulation' | 'official'): Promise<{ ok: true; result: DrawResult } | { ok: false; error: string }> {
  const svc = await guard(); const id = z.string().uuid().parse(contestId);
  return performDraw(svc, id, kind === 'official' ? 'official' : 'simulation', 'administration (mode présentation)');
}
