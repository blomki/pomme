-- Reprise (fiche #190, ADR 0059) : pour chaque produit déjà mis au catalogue d'une AMAP, une
-- ligne amap_product avec son dernier prix, et « retiré à partir de » ce mois-là s'il était
-- retiré de son catalogue le plus récent. Sans cela, un produit retiré avant la fiche
-- reviendrait dans les mois suivants, et un produit jamais retiré n'aurait pas de prix de départ.
-- Écrite à la main : Drizzle ne décrit pas une reprise de données (ADR 0009).
INSERT INTO "amap_product" ("id", "amap_id", "product_id", "price_cents", "removed_from")
SELECT DISTINCT ON (ci."amap_id", ci."product_id")
  gen_random_uuid(),
  ci."amap_id",
  ci."product_id",
  ci."price_cents",
  CASE WHEN ci."removed_at" IS NOT NULL THEN c."month" END
FROM "catalog_item" ci
JOIN "catalog" c ON c."id" = ci."catalog_id"
ORDER BY ci."amap_id", ci."product_id", c."month" DESC
ON CONFLICT ("amap_id", "product_id") DO NOTHING;
