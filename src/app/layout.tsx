import './globals.css';
import type { Metadata, Viewport } from 'next';
import Stats from '@/components/Stats';
import ElitePublicHeader from '@/components/ElitePublicHeader';
import './elite-public.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.coachpadeltoulouse.fr'),
  title: 'Réserver un cours de padel à Toulouse — Coach Padel Toulouse',
  description: "Réservez un cours de padel individuel, duo ou collectif avec Benjamin Lespes à l'Ace Padel Club de Colomiers, près de Toulouse.",
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b0d0c' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <ElitePublicHeader />
        {children}
        <Stats />
      </body>
    </html>
  );
}
