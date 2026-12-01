import { getTranslations } from "next-intl/server";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { requireAmapAdminPage } from "@/server/auth/guards";
import { quarterLabel } from "@/server/duty-notices";
import { getDutyAdmin, getQuarterGaps } from "@/server/duty-plans";
import { DutyAnswers } from "@/ui/admin/DutyAnswers";
import { MissingMonthsAlert } from "@/ui/admin/MissingMonthsAlert";
import { LinkButton } from "@/ui/navigation/LinkButton";
import { PageBanner } from "@/ui/layout/PageBanner";

type Props = { params: Promise<{ amap: string }> };

// [domaine]/<amap>/admin/permanences/disponibilites : disponibilités des amapiens pour les
// permanences du prochain trimestre (story G1, écran A8).
export default async function DutyAnswersPage({ params }: Props) {
  const { amap: slug } = await params;
  const { ctx } = await requireAmapAdminPage(slug);
  const { view, gaps } = await withAmapContext(getDatabase(), ctx, async (tx, c) => {
    const admin = await getDutyAdmin(tx, c);
    // Mois du trimestre sans distribution (fiche #158).
    return { view: admin, gaps: await getQuarterGaps(tx, c, admin.quarterStart) };
  });
  const t = await getTranslations("Admin.duty");
  return (
    <>
      <LinkButton href={`/${slug}/admin/permanences`} sx={{ mb: 2 }}>
        {t("back")}
      </LinkButton>
      <PageBanner title={t("title", { quarter: quarterLabel(view.quarterStart) })}>
        {t("intro", { count: view.distributionCount })}
      </PageBanner>
      <MissingMonthsAlert amapSlug={slug} {...gaps} />
      <DutyAnswers key={view.plan?.id ?? "new"} amapSlug={slug} view={view} />
    </>
  );
}
