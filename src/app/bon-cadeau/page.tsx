import type { Metadata } from 'next';
import { serviceClient, isSupabaseConfigured } from '@/lib/supabase/admin';
import { stripeConfigured } from '@/lib/stripe';
import { pageHeroCampaign } from '@/lib/campaigns-server';
import { activeContest } from '@/lib/contests-server';
import { fmtDate } from '@/lib/contests';
import Hero from './Hero';
import Configurator, { type Product } from './Configurator';
import './bc.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Offrir du padel — carte cadeau cours de padel à Toulouse',
  description: 'Offrez des cours de padel avec Benjamin Lespes à l’Ace Padel Club de Colomiers : carte cadeau PDF envoyée par e-mail, paiement sécurisé.',
  alternates: { canonical: '/bon-cadeau' },
  openGraph: {
    title: 'Offrez du padel — carte cadeau', description: 'Un ou plusieurs cours de padel avec Benjamin Lespes, à offrir en PDF.', type: 'website', url: '/bon-cadeau', siteName: 'Coach Padel Toulouse', locale: 'fr_FR',
    images: [{ url: '/og-carte-cadeau.jpg', width: 1200, height: 630, alt: 'Carte cadeau Coach Padel Toulouse : 1, 3 ou 5 séances de coaching individuel avec Benjamin Lespes, à 45, 135 ou 200 €' }],
  },
  twitter: { card: 'summary_large_image', title: 'Offrez du padel — carte cadeau', description: 'Un ou plusieurs cours de padel avec Benjamin Lespes, à offrir en PDF.', images: ['/og-carte-cadeau.jpg'] },
};

const parisToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());

export default async function Page({ searchParams }: { searchParams: Promise<{ annule?: string; offre?: string; c?: string }> }) {
  const sp = await searchParams; const today = parisToday();
  const { data } = isSupabaseConfigured() ? await serviceClient().from('voucher_products').select('*').eq('active', true).order('sort') : { data: [] as any[] };
  const products: Product[] = ((data ?? []) as any[]).map(p => ({
    code: p.code, label: p.label, description: p.description, credits: p.credits, price_cents: p.price_cents, validity_days: p.voucher_validity_days,
    promo: p.promo_label && (!p.promo_until || p.promo_until >= today) ? p.promo_label : null,
  }));
  const heroCampaign = await pageHeroCampaign();
  const ac = await activeContest();
  const contest = ac ? { prize: ac.prize_label, rulesUrl: ac.rules_url, chances: Object.fromEntries(ac.rules.map(r => [r.product_code, r.tickets])), drawLabel: ac.draw_at ? fmtDate(ac.draw_at) : null } : null;
  const initial = products.find(p => p.code === sp.offre)?.code ?? products[0]?.code ?? '';
  const months = products.length ? Math.round(Math.min(...products.map(p => p.validity_days)) / 30.4) : 12;
  return (
    <div className="bc">
      <link rel="stylesheet" href="/css/evs.css" />
      {products.length > 0 && <Hero products={products} initial={initial} media={heroCampaign?.media ?? null} eyebrow={heroCampaign?.eyebrow ?? null} contest={heroCampaign?.contest ?? null} months={months} />}
      <section className="bc-sheet" id="configurateur" aria-label="Configurer votre carte cadeau">
        <div className="bc-wrap">
          {sp.annule && <div className="bc-notice" role="status">Paiement annulé : aucun montant n’a été débité. Vos informations sont conservées, vous pouvez reprendre.</div>}
          {products.length > 0
            ? <Configurator contest={contest} products={products} paymentEnabled={stripeConfigured()} cancelled={!!sp.annule} initialProduct={products.find(p => p.code === sp.offre)?.code} campaign={/^[0-9a-f-]{36}$/i.test(sp.c ?? '') ? sp.c : undefined} />
            : <div className="bc-empty">Les cartes cadeaux ne sont pas disponibles pour le moment.</div>}
        </div>
      </section>
    </div>
  );
}
