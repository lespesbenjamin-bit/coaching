import { describe, it, expect, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { buildVoucherPdf } from '../src/lib/vouchers';
const v = { id: 'x', code: 'ABCDEFGHJK', label: '5 cours individuels', credits: 5, amount_cents: 20000, status: 'paid', buyer_name: 'Marie Dupont', buyer_email: 'm@test.fr', recipient_name: 'Alexandre', message: 'Joyeux Noël ! À toi de jouer.', expires_at: '2027-05-29T10:00:00Z', email_sent_at: null };
describe('carte cadeau PDF (paysage)', () => {
  it('une page paysage 842 × 420, PDF valide, avec accents', async () => {
    const b = Buffer.from(await buildVoucherPdf(v, 'https://x')); expect(b.subarray(0, 5).toString()).toBe('%PDF-');
    const { PDFDocument } = await import('pdf-lib'); const d = await PDFDocument.load(b); expect(d.getPageCount()).toBe(1); expect(d.getPage(0).getSize()).toEqual({ width: 842, height: 420 });
  });
  it('sans bénéficiaire ni message, texte très long, emoji : aucune erreur', async () => {
    await buildVoucherPdf({ ...v, recipient_name: null, message: null }, 'https://x');
    await buildVoucherPdf({ ...v, recipient_name: 'X'.repeat(80), message: 'très long message '.repeat(25) + '🎾', expires_at: null }, 'https://x');
  });
});
