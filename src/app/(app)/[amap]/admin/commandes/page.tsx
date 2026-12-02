import { getTranslations } from "next-intl/server";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { getAmapParameters } from "@/server/amap-settings";
import { requireAmapAdminPage } from "@/server/auth/guards";
import { getDashboardOrderPeriod } from "@/server/order-periods";
import { OrderPeriodBanner } from "@/ui/admin/OrderPeriodBanner";
import { ParametersCard } from "@/ui/admin/ParametersCard";
import { PageBanner } from "@/ui/layout/PageBanner";

type Props = { params: Promise<{ amap: string }> };

// [domaine]/<amap>/admin/commandes : la commande du mois (story D2 : dates, relance, clôture,
// réouverture) et son réglage, le rappel avant la clôture (D5). Une page par thème (ADR 0051) :
// c'est ici, et seulement ici, que se font ces actions ; le tableau de bord n'en montre qu'un
// résumé, avec le bouton « Gestion des commandes » (#172).
export default async function AdminOrdersPage({ params }: Props) {
  const { amap: slug } = await params;
  const { ctx } = await requireAmapAdminPage(slug);
  const data = await withAmapContext(getDatabase(), ctx, async (tx, c) => ({
    period: await getDashboardOrderPeriod(tx, c),
    parameters: await getAmapParameters(tx, c),
  }));
  const t = await getTranslations("Admin.ordersPage");
  const tb = await getTranslations("Banners");
  return (
    <>
      <PageBanner title={t("title")}>{tb("adminOrders")}</PageBanner>
      <OrderPeriodBanner amapSlug={slug} period={data.period} />
      <ParametersCard
        amapSlug={slug}
        topic="orders"
        keys={["orderReminderDays"]}
        values={data.parameters}
      />
    </>
  );
}
