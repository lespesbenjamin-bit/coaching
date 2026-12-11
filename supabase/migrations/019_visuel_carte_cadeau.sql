-- Remplace la photo du Père Noël par le nouveau visuel « carte cadeau » dans la campagne de Noël
-- (bannière de l'accueil et en-tête de la page /bon-cadeau). Idempotent ; ne touche pas une image importée depuis l'administration.
update public.campaigns
   set media_path = '/img/carte-cadeau-noel-2026.webp'
 where media_path = '/img/podium-noel-2026.webp';
