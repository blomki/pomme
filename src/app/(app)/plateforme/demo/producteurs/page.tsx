import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";

import type { ProducerProduct } from "@/server/catalogs";
import type { MyProducer } from "@/server/producers";
import { DesktopShell } from "@/ui/layout/DesktopShell";
import { PageBanner } from "@/ui/layout/PageBanner";
import { MyProducers } from "@/ui/referent/MyProducers";

import { AmapThemeBoundary } from "../../../../_components/AmapThemeBoundary";
import { demoPagesEnabled } from "../../../../_components/demo-pages";

// « Mes producteurs » du référent, de démonstration (développement et CI seulement) : données
// fixes et fictives, pour une capture visuelle qui ne bouge pas (fiche #191).
const producers: MyProducer[] = [
  {
    id: "00000000-0000-7000-8000-000000000101",
    producerId: "00000000-0000-7000-8000-000000000201",
    name: "Ferme du Coteau",
    category: "Œufs et volailles",
    active: true,
    shortDescription: "",
    description: "",
    phone: "+33639980050",
    email: "contact@example.org",
    checkPayee: "EARL du Coteau",
    distanceKm: 12,
    photoUrl: null,
    photoAlt: "",
  },
];

const product = (n: number, name: string, priceCents: number | null, state = "") => ({
  productId: `00000000-0000-7000-8000-00000000030${n}`,
  name,
  priceCents,
  removed: state !== "",
  archived: state === "archived",
});
const products: Record<string, ProducerProduct[]> = {
  [producers[0]!.id]: [
    product(1, "Œufs, boîte de 6", 320),
    product(2, "Œufs, boîte de 12", 600),
    product(3, "Poulet fermier, environ 1,8 kg", 1850),
    product(4, "Terrine de campagne, 180 g", null),
    product(5, "Pintade, environ 1,2 kg", 1500, "removed"),
    product(6, "Canard gras", 2400, "archived"),
  ],
};

export default async function MyProducersDemoPage() {
  await connection();
  if (!demoPagesEnabled()) notFound();
  const t = await getTranslations("Referent.producers");
  const tb = await getTranslations("Banners");
  return (
    <AmapThemeBoundary slug="hommesdeterre">
      <DesktopShell title="AMAP de démonstration" area="referent" amapSlug="hommesdeterre">
        <PageBanner title={t("title")}>{tb("referentProducers")}</PageBanner>
        <MyProducers
          amapSlug="hommesdeterre"
          producers={producers}
          products={products}
          photoEnabled={false}
        />
      </DesktopShell>
    </AmapThemeBoundary>
  );
}
