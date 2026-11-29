import { describe, it, expect, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { buildDrawPv } from '../src/lib/contests-pv';

const base = { contest: { name: 'Grand jeu concours de Noël 2026', code_prefix: 'NOEL26', prize_label: '10 heures de coaching individuel', starts_at: '2026-11-29T16:00:00Z', closes_at: '2026-12-24T22:59:59Z', draw_at: '2026-12-26T11:00:00Z', winners_count: 1, substitutes_count: 2, frozen_count: 120, frozen_hash: 'ab'.repeat(32), closed_at: '2026-12-25T08:00:00Z' },
  draw: { id: 'd1', kind: 'official', eligible_count: 120, eligible_hash: 'ab'.repeat(32), created_by: 'administration', created_at: '2026-12-26T11:00:00Z', validated_at: '2026-12-26T11:05:00Z', voided_at: null, void_reason: null },
  winners: [{ rank: 1, role: 'winner', code: 'NOEL26-0007', name: 'Marie Dupont 🎾', email: 'm@test.fr', notified_at: null }, { rank: 2, role: 'substitute', code: 'NOEL26-0042', name: 'Paul Martin', email: 'p@test.fr', notified_at: null }],
  audit: [{ at: '2026-11-29T16:05:00Z', actor: 'système', action: 'tickets_issued' }] };
describe('procès-verbal', () => {
  it('produit un PDF valide, même avec un caractère non encodable', async () => { const b = await buildDrawPv(base); expect(Buffer.from(b).subarray(0, 5).toString()).toBe('%PDF-'); expect(b.length).toBeGreaterThan(1500); });
  it('tirage annulé, non validé, simulation et longue liste : aucune erreur', async () => {
    await buildDrawPv({ ...base, draw: { ...base.draw, voided_at: '2026-12-26T12:00:00Z', void_reason: 'Erreur constatée' } });
    await buildDrawPv({ ...base, draw: { ...base.draw, validated_at: null } });
    await buildDrawPv({ ...base, draw: { ...base.draw, kind: 'simulation' }, audit: Array.from({ length: 60 }, (_, i) => ({ at: '2026-12-01T10:00:00Z', actor: 'système', action: 'a' + i })) });
  });
});
