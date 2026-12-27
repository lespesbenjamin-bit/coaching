# coachpadeltoulouse.fr

Site vitrine statique (dans `public/`, URL inchangées) + module de réservation Next.js (`src/`).

## Routes
- `/` et `/*.html` : site vitrine statique (réécriture de `/` vers `/index.html` dans `next.config.mjs`)
- `/reservation` : réservation publique (cours individuel, duo, collectif)
- `/admin/login`, `/admin/agenda` : espace coach (protégé côté serveur + RLS)
- `/api/slots`, `/api/bookings` : API publique ; `/api/admin/*` : API admin

## Mise en route
1. Supabase : exécuter `supabase/migrations/001_agenda.sql` (éditeur SQL).
2. Créer l'utilisateur admin (Authentication > Users), puis :
   `insert into public.admin_profiles (user_id, display_name) values ('<UUID>', 'Benjamin');`
3. Variables d'environnement Vercel (voir `.env.example`) :
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secrète, serveur uniquement),
   `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFY_EMAIL`.
4. Vercel > Settings > Build : Framework Preset = **Next.js** (pour la branche de prévisualisation d'abord).

## Règles
- Confirmation automatique uniquement si créneau en mode `auto` ET « terrain sécurisé » coché.
- Une demande en attente bloque ses places ; refus/annulation les libèrent.
- Aucune intégration Coins : `src/lib/courts/CourtProvider.ts` n'est qu'une interface.

## Développement
`npm install` · `npm run dev` · `npm test` · `npm run build`

## Sprint 2 — back-office (groupes, cycles, packs, crédits)

- Migration `supabase/migrations/003_backoffice.sql` (additive, à exécuter après 001 et 002).
- Pages admin : `/admin` (tableau de bord), `/admin/agenda`, `/admin/groupes`, `/admin/seances/[id]`, `/admin/joueurs` (+ `fiche/[id]`), `/admin/packs`, `/admin/parametres`.
- Crédits : journal en ajout seul `credit_transactions` ; solde = somme des mouvements (`v_credit_balance`). Règles (délai d'annulation 24 h par défaut, absence non justifiée, réservation immédiate du crédit) dans `app_settings`.
- Tests SQL (PostgreSQL jetable, jamais la production) : `tests/sql/run.sh` — 71 vérifications (groupes, cycles, crédits, présences, rattrapages, sécurité, non-régression Sprint 1).

## Abonnement iCloud du coach (correctif proposé)
- Aucun changement de schéma, aucun import ni écriture. Le flux lit la base et BookMyCoach à chaque requête.
- Configurer `BOOKMYCOACH_CALENDAR_URL` et un jeton indépendant `COACH_CALENDAR_TOKEN` (par exemple `openssl rand -hex 32`). Ne jamais committer ces valeurs.
- Dans Espace coach → Paramètres → Synchronisation des agendas, copier le lien privé. S'abonner depuis Calendrier Mac/iPhone à `https://coachpadeltoulouse.fr/api/calendar/coach?token=JETON` (abonnement, pas import de fichier). Choisir iCloud si proposé pour partager l'abonnement entre appareils. Fréquence réelle contrôlée par Apple.
- Ce lien est un secret porteur d'accès. Ne pas le transmettre par mail ou chat ni dans les logs/analytics ; vérifier la politique de logs de l'hébergeur et renouveler le jeton s'il fuit. Le flux n'inclut ni noms clients, ni notes, ni coordonnées, ni prix.
- Fenêtre glissante -30/+365 jours. Inclut groupes, séances réservées (demandes en attente marquées provisoires), blocages et tournois du module finances dont l'horaire est déterminable. Exclut créneaux libres, annulations, séances suspendues et archives coaching financières. Les événements déplacés gardent le même UID.
- Si BookMyCoach, une requête DB ou la limite de lecture échoue, le flux répond 503 plutôt que de présenter un agenda incomplet. Les récurrences BookMyCoach restent non prises en charge : vérifier un vrai flux anonymisé avant mise en production. Lecture paginée par identifiant, avec une limite de sécurité de 10 000 lignes par source.
- Les chevauchements entre sources ne sont jamais fusionnés par simple horaire : deux réservations distinctes peuvent être un vrai conflit. Ils restent visibles. Aucune disponibilité BookMyCoach n'est modifiée.
- Tester en environnement isolé sans secrets ni données de production avant déploiement.

La branche `fix/calendar-sync-isolated` désactive explicitement les déploiements Git automatiques Vercel; ne pas fusionner avant validation.
