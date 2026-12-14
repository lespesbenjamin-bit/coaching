import type { ImportRow } from './csv';

/**
 * Sources de données des tournois — la couche qui alimente la base. L'interface publique ne lit JAMAIS une source directement : elle lit la base.
 * Changer de fournisseur = ajouter une source ici, sans toucher au front.
 *
 * Ordre de préférence : 1) API officielle ou flux autorisé, 2) partenariat / autorisation de réutilisation, 3) fichiers CSV autorisés, 4) collecte automatisée
 * uniquement si les conditions d'utilisation et une autorisation écrite le permettent. Aucune connexion, aucun CAPTCHA, aucune protection ne doit être contournés.
 */
export type SourceResult = { rows: ImportRow[]; errors: { line: number; message: string }[]; diagnostic?: string };
export type TournamentSource = {
  id: string;                    // enregistré dans tournaments.source
  label: string;
  /** Une source automatique n'est exécutée que si elle est activée ET configurée (ex. clé d'API fournie par la FFT). */
  automatic: boolean;
  enabled: () => boolean;
  fetchAll?: () => Promise<SourceResult>;
  note: string;
};

export const SOURCES: TournamentSource[] = [
  { id: 'csv', label: 'Import CSV (administration)', automatic: false, enabled: () => true, note: 'Fichier CSV préparé ou exporté depuis une source autorisée, prévisualisé avant import.' },
  { id: 'manual', label: 'Saisie manuelle', automatic: false, enabled: () => true, note: 'Tournois saisis dans l’administration ; jamais écrasés par un import.' },
  {
    id: 'fft-tenup', label: 'FFT / Ten’Up (recherche publique)', automatic: true,
    enabled: () => process.env.FFT_TENUP_ENABLED === '1' && process.env.FFT_IMPORT_DISABLED !== '1',
    fetchAll: async () => (await import('./tenup-server')).fetchTenup(),
    note: 'Désactivée par défaut. Même méthode que Padel Coach Hub (recherche publique Ten’Up, sans compte). Activer avec FFT_TENUP_ENABLED=1 ; coupure d’urgence : FFT_IMPORT_DISABLED=1. Les conditions d’utilisation de Ten’Up restent à vérifier.',
  },
];
export const sourceById = (id: string) => SOURCES.find(s => s.id === id);
export const automaticSources = () => SOURCES.filter(s => s.automatic && s.enabled() && s.fetchAll);
