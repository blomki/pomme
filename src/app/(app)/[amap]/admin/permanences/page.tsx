import Stack from "@mui/material/Stack";
import { getTranslations } from "next-intl/server";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { getAmapParameters } from "@/server/amap-settings";
import { requireAmapAdminPage } from "@/server/auth/guards";
import { quarterLabel } from "@/server/duty-notices";
import { getPlanningBanner } from "@/server/duty-planning";
import { getQuarterGaps } from "@/server/duty-plans";
import { DutyBanner } from "@/ui/admin/DutyBanner";
import { MissingMonthsAlert } from "@/ui/admin/MissingMonthsAlert";
import { ParametersCard } from "@/ui/admin/ParametersCard";
import { LinkButton } from "@/ui/navigation/LinkButton";
import { PageBanner } from "@/ui/layout/PageBanner";

type Props = { params: Promise<{ amap: string }> };

// [domaine]/<amap>/admin/permanences : les permanences des bénévoles (stories G1 et G2), séparées
// des distributions (ADR 0051). Bandeau du prochain trimestre (réponses des amapiens, planning),
// accès à l'éditeur des deux trimestres, et réglages des permanences.
export default async function DutiesPage({ params }: Props) {
  const { amap: slug } = await params;
  const { ctx } = await requireAmapAdminPage(slug);
  const { banner, parameters, gaps } = await withAmapContext(getDatabase(), ctx, async (tx, c) => {
    const planning = await getPlanningBanner(tx, c);
    return {
      banner: planning,
      parameters: await getAmapParameters(tx, c),
      // Mois du prochain trimestre sans distribution (fiche #158).
      gaps: await getQuarterGaps(tx, c, planning.quarterStart),
    };
  });
  const t = await getTranslations("Admin.dutyPlanning");
  const tn = await getTranslations("Nav.admin");
  const tb = await getTranslations("Banners");
  const base = `/${slug}/admin/permanences`;
  return (
    <>
      <PageBanner title={tn("duties")}>{tb("adminDuties")}</PageBanner>
      <MissingMonthsAlert amapSlug={slug} {...gaps} />
      <DutyBanner amapSlug={slug} quarter={quarterLabel(banner.quarterStart)} banner={banner} />
      <Stack direction="row" sx={{ mt: 3, flexWrap: "wrap", gap: 1.5 }}>
        <LinkButton href={`${base}/editeur?trimestre=en-cours`} variant="outlined">
          {t("editCurrent")}
        </LinkButton>
      </Stack>
      <ParametersCard
        amapSlug={slug}
        topic="duties"
        keys={["volunteersPerDistribution", "experiencedThreshold"]}
        values={parameters}
      />
    </>
  );
}
