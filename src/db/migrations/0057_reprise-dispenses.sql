-- Reprise (fiche #194) : les référents et les admins actuels sont dispensés de permanences,
-- comme le seront ceux qui recevront ces rôles. Les autres membres de leur foyer ne le sont pas.
-- Écrite à la main : Drizzle ne décrit pas une reprise de données (ADR 0009).
UPDATE "household_member" hm
SET "duty_exempt" = true
WHERE hm."archived_at" IS NULL
  AND EXISTS (
    SELECT 1 FROM "amap_role" r
    WHERE r."amap_id" = hm."amap_id"
      AND r."user_id" = hm."user_id"
      AND r."role" IN ('admin', 'referent')
  );
