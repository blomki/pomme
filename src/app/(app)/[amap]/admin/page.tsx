import Box from "@mui/material/Box";
import { getTranslations } from "next-intl/server";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { getMembershipProgress, listFollowUpTasks } from "@/server/admin-tasks";
import { requireAmapAdminPage } from "@/server/auth/guards";
import { getDashboardOrderPeriod } from "@/server/order-periods";
import { blockingTasks } from "@/server/producers";
import { DashboardTasks, MembershipCard } from "@/ui/admin/DashboardTasks";
import { OrderPeriodCard } from "@/ui/admin/OrderPeriodCard";
import { PageBanner } from "@/ui/layout/PageBanner";

type Props = { params: Promise<{ amap: string }> };

// Administration d'une AMAP (ordinateur) : [domaine]/<amap>/admin. Tableau de bord (écran A1) :
// avancement des adhésions et, à sa droite, celui des commandes du mois (D2, résumé seul : les
// actions sont sur la page Commandes, #172), puis la liste de tâches, « Bloquant » et
// « À suivre » (H3).
export default async function AdminHomePage({ params }: Props) {
  const { amap: slug } = await params;
  const { ctx } = await requireAmapAdminPage(slug);
  const data = await withAmapContext(getDatabase(), ctx, async (tx, c) => ({
    blocking: await blockingTasks(tx, c),
    followUp: await listFollowUpTasks(tx, c),
    memberships: await getMembershipProgress(tx, c),
    period: await getDashboardOrderPeriod(tx, c),
  }));
  const t = await getTranslations("Admin");
  const tb = await getTranslations("Banners");
  return (
    <>
      <PageBanner title={t("title")}>{tb("adminDashboard")}</PageBanner>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
          gap: 3,
          mb: 3,
        }}
      >
        <MembershipCard amapSlug={slug} progress={data.memberships} />
        <OrderPeriodCard amapSlug={slug} period={data.period} />
      </Box>
      <DashboardTasks
        amapSlug={slug}
        blocking={data.blocking}
        todo={data.followUp.todo}
        done={data.followUp.done}
      />
    </>
  );
}
