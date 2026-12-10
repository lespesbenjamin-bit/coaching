# Refonte back-office — branche refonte/backoffice-marketing

Sources auditées : coaching 3db7c0c, PADEL-MANAGER 9193768.
Le shell Frame, l'échelle typographique Inter, les cartes, badges, champs et navigation mobile de Manager sont adaptés en CSS et React pour Next 15 sans introduire Tailwind 4 ni changer l'authentification.
Identité commerciale conservée : noir #0b0d0c, citron #d9ff3f.

## Architecture et sécurité

- Routes existantes, actions serveur, middleware, auth, modèles Supabase et vitrine conservés.
- CSS sous .coach-admin, navigation issue du composant AdminNav.
- CRM en lecture seule, accessible après getAdminUser(), données existantes ; aucune migration, aucun envoi.
- Segments actifs/inactifs basés sur la date de séance de la dernière réservation confirmée/terminée, future incluse. Contact sans réservation connue != prospect commercial qualifié. Seuil renouvellement <=2 crédits attribués. Si les requêtes atteignent 1000 lignes ou échouent, segments masqués.
- Campagnes, bons, concours et statistiques conservent leurs gestionnaires actuels.
- Le consentement sportif existant ne vaut pas consentement commercial.

## Avant production

Tester l'interface authentifiée contre une base de test, notamment mobile, formulaires, navigation, réservations, crédits, concours et paiements en mode test. Ne pas configurer un environnement partagé avec les secrets de production.
Les campagnes multicanales, le calendrier marketing éditable et les historiques de relance persistants nécessitent une conception de données additive et une validation des permissions de communication ; ils ne sont pas implémentés ici. Le CRM fournit des suggestions et brouillons types uniquement.
Aucune fusion des données de Manager n'est effectuée.
