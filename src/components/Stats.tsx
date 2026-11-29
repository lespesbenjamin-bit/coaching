'use client';
import Script from 'next/script';
import { usePathname } from 'next/navigation';

/** Statistiques de fréquentation Vercel (sans cookie), comme sur les pages vitrine. Exclut l'administration. */
export default function Stats() {
  const path = usePathname() ?? '';
  if (path.startsWith('/admin')) return null;
  return <Script src="/_vercel/insights/script.js" strategy="afterInteractive" data-sdkn="@vercel/analytics" />;
}
