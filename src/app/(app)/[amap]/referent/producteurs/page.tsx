import Typography from "@mui/material/Typography";
import { getTranslations } from "next-intl/server";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { requireAmapReferentPage } from "@/server/auth/guards";
import { listProducerProducts, type ProducerProduct } from "@/server/catalogs";
import { storageSettings } from "@/server/files/settings";
import { listMyProducers } from "@/server/producers";
import { MyProducers } from "@/ui/referent/MyProducers";
import { PageBanner } from "@/ui/layout/PageBanner";

type Props = { params: Promise<{ amap: string }> };

// [domaine]/<amap>/referent/producteurs : « Mes producteurs » (story C1, écran R5), avec les
// produits de chacun dans l'AMAP (fiche #191).
export default async function MyProducersPage({ params }: Props) {
  const { amap: slug } = await params;
  const { ctx } = await requireAmapReferentPage(slug);
  const { producers, products } = await withAmapContext(getDatabase(), ctx, async (tx, c) => {
    const list = await listMyProducers(tx, c);
    // Une requête après l'autre : une transaction n'a qu'une connexion.
    const byProducer: Record<string, ProducerProduct[]> = {};
    for (const p of list) byProducer[p.id] = await listProducerProducts(tx, c, p.id);
    return { producers: list, products: byProducer };
  });
  const t = await getTranslations("Referent.producers");
  const tb = await getTranslations("Banners");
  return (
    <>
      <PageBanner title={t("title")}>{tb("referentProducers")}</PageBanner>
      {producers.length === 0 ? (
        <Typography>{t("empty")}</Typography>
      ) : (
        <MyProducers
          amapSlug={slug}
          producers={producers}
          products={products}
          photoEnabled={storageSettings() !== null}
        />
      )}
    </>
  );
}
