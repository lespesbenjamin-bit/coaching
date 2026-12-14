import { guard } from '@/lib/backoffice';
import AdminNav from '@/components/AdminNav';
import Flash from '@/components/Flash';
import Wizard from './Wizard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Import de tournois — administration', robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams; await guard();
  return (
    <main className="main"><div className="wrap">
      <AdminNav current="tournois" />
      <p><a href="/admin/tournois">← Tous les tournois</a></p>
      <h1 style={{ fontSize: 30, margin: '8px 0' }}>Importer des tournois (CSV)</h1>
      <p className="muted" style={{ marginBottom: 12 }}>Le fichier est d’abord analysé : tu vois ce qui sera créé, mis à jour, ignoré ou signalé, puis tu confirmes. Séparateur « ; » ou « , », dates JJ/MM/AAAA ou AAAA-MM-JJ. Colonnes obligatoires : nom, catégorie, date. N’importe que des données que tu as le droit de réutiliser.</p>
      <p style={{ marginBottom: 12 }}><a className="btn ghost" href="/admin/tournois/import/modele">Télécharger le modèle CSV</a></p>
      <Flash ok={sp.ok} err={sp.err} />
      <Wizard />
    </div></main>
  );
}
