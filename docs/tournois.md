# Espace Tournois — documentation

Pages publiques : `/tournois-padel` (national), `/tournois-padel-toulouse`, `/tournois-padel-occitanie`, fiches `/tournois-padel/<slug>` (+ `/ics`).
Démonstration (données **fictives**, jamais stockées, `noindex`) : `/tournois-padel?demo=1`.

## Données
- Tables (migration `022_tournois.sql`) : `tournament_clubs`, `tournament_events`, `tournament_favorites`, `tournament_sync_logs`.
  (`public.tournaments` existe déjà : journal personnel des joueurs, non touché.)
- Lecture publique : tournois **publiés** uniquement ; écriture : administrateur ; favoris : privés (RLS).
- `manual_fields` : champs corrigés à la main dans l'administration, jamais écrasés par un import. Un tournoi saisi à la main (`source = manual`) n'est jamais écrasé.
- Une valeur vide dans un CSV n'efface jamais une donnée existante. Le statut d'inscription reste « inconnu » tant qu'il n'est pas renseigné : il n'est jamais déduit.

## Sources (`src/lib/tournaments/sources.ts`)
Ordre : 1) API officielle / flux autorisé, 2) partenariat ou autorisation de réutilisation, 3) CSV autorisé, 4) collecte automatisée seulement si les conditions et une autorisation écrite le permettent. Aucune connexion, CAPTCHA ou protection n'est contourné.
Aujourd'hui : **CSV** et **saisie manuelle** actifs ; `fft-tenup` est un emplacement **désactivé** (aucune API publique autorisée connue). Pour brancher une source : implémenter `fetchAll()` (retourne des `ImportRow`), passer `enabled()` à vrai.
Synchronisation quotidienne : route `GET /api/cron/tournois-sync` (en-tête `Authorization: Bearer $CRON_SECRET`). **Rien n'est planifié** (pas d'entrée dans `vercel.json`) ; à activer seulement avec une source autorisée.

## Import CSV (admin → Tournois → Importer)
Modèle téléchargeable. Colonnes : `id;nom;categorie;type;age;club;ville;code_postal;date;date_fin;heure;date_limite;lien_inscription;statut;prix;paires;description` (alias français/anglais acceptés, séparateur `;` `,` ou tabulation, dates JJ/MM/AAAA ou AAAA-MM-JJ). Aperçu avant import ; le plan est recalculé côté serveur à la confirmation ; nouveaux tournois en brouillon sauf case cochée.

## Catégories FFT
2026 : P25, P50, P100, P250, P500, P1000, P1500, P2000. 2027 (réforme, à confirmer sur fft.fr) : P1500 supprimée, P3000 créée à partir du 01/09/2026 (`src/lib/tournaments/categories.ts`). Catégories d'âge : U10, U12, U14, U16, U18, +45, +55.

## Carte
Leaflet + markercluster. Fond par défaut : Plan IGN (Géoplateforme, gratuit sans clé). Surcharge : `NEXT_PUBLIC_TILE_URL`, `NEXT_PUBLIC_TILE_ATTRIBUTION`. Recherche de villes : `geo.api.gouv.fr` (repli sur une liste locale). Aucun secret côté client.

## Évolutions prévues (non développées)
Alertes, recherche de partenaire, historique, calculateur de points FFT : les types et la fiche tournoi laissent la place (bloc « points FFT : bientôt »).
