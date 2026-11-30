-- Migration écrite à la main (générée vide par « drizzle-kit generate --custom ») : Drizzle ne
-- sait pas décrire une fonction (voir ADR 0009). Fiche #146, ADR 0052.
--
-- « Mes permanences » : l'amapien voit, pour chaque distribution où il est de permanence, les
-- autres bénévoles et de quoi les joindre (pour s'organiser ou échanger une date). La Row Level
-- Security ne lui laisse lire que les membres de son propre foyer ; cette fonction lit sans elle
-- (SECURITY DEFINER) mais ne renvoie que :
-- - les distributions de l'AMAP courante où la personne connectée a une case ;
-- - d'un planning déjà envoyé (jamais un brouillon de l'admin) ;
-- - les autres personnes de ces mêmes distributions : prénom, nom, téléphone, place.
-- Ce sont les informations déjà imprimées sur la feuille d'émargement.
CREATE FUNCTION public.my_duty_mates()
RETURNS TABLE (
  distribution_id uuid,
  user_id uuid,
  first_name text,
  last_name text,
  phone text,
  slot_position integer
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT other.distribution_id, u.id, u.first_name, u.last_name, u.phone, other.position
  FROM public.duty_slot mine
  JOIN public.duty_plan p
    ON p.id = mine.duty_plan_id AND p.amap_id = mine.amap_id AND p.status = 'sent'
  JOIN public.duty_slot other
    ON other.distribution_id = mine.distribution_id
    AND other.amap_id = mine.amap_id
    AND other.user_id <> mine.user_id
  JOIN public."user" u ON u.id = other.user_id
  WHERE mine.user_id = nullif(current_setting('app.user_id', true), '')::uuid
    AND mine.amap_id = nullif(current_setting('app.amap_id', true), '')::uuid
  ORDER BY other.distribution_id, other.position;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.my_duty_mates() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.my_duty_mates() TO pomme_app;
