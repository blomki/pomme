import Stack from "@mui/material/Stack";
import { getTranslations } from "next-intl/server";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { parseMonth } from "@/domain/distributions";
import { formatDate } from "@/i18n/dates";
import { requireAmapAdminPage } from "@/server/auth/guards";
import { getDistributionSettings, listDistributions } from "@/server/distributions";
import { getMonthDuties } from "@/server/duty-planning";
import { DistributionPlanning } from "@/ui/admin/DistributionPlanning";
import { LinkButton } from "@/ui/navigation/LinkButton";
import { PageBanner } from "@/ui/layout/PageBanner";

type Props = {
  params: Promise<{ amap: string }>;
  searchParams: Promise<{ mois?: string }>;
};

// [domaine]/<amap>/admin/distributions?mois=2026-12 : calendrier des distributions d'un mois
// (story D1) et feuille d'émargement (E3). Les bénévoles y sont affichés en lecture ; le planning
// des permanences a sa propre page (/admin/permanences, ADR 0051). Ancienne adresse :
// /admin/planning, redirigée (next.config.ts).
export default async function DistributionsPage({ params, searchParams }: Props) {
  const { amap: slug } = await params;
  const { mois } = await searchParams;
  // Mois demandé, sinon le mois en cours à Paris.
  const month = parseMonth(mois ?? "") ?? formatDate(new Date(), "yyyy-MM");
  const { ctx } = await requireAmapAdminPage(slug);
  const { settings, distributions, duties } = await withAmapContext(
    getDatabase(),
    ctx,
    async (tx, c) => ({
      settings: await getDistributionSettings(tx, c),
      distributions: await listDistributions(tx, c, month),
      duties: await getMonthDuties(tx, c, month),
    }),
  );
  const t = await getTranslations("Admin.planning");
  const tb = await getTranslations("Banners");
  return (
    <>
      <PageBanner title={t("title")}>{tb("adminPlanning")}</PageBanner>
      {/* Feuille d'émargement du mois affiché, prête à imprimer (story E3). */}
      <Stack direction="row" sx={{ mb: 3, flexWrap: "wrap", gap: 1.5 }}>
        <LinkButton href={`/${slug}/emargement/${month}`} variant="outlined">
          {t("signInSheet", { month: formatDate(`${month}-01T12:00:00Z`, "MMMM yyyy") })}
        </LinkButton>
      </Stack>
      <DistributionPlanning
        key={month}
        amapSlug={slug}
        month={month}
        settings={settings}
        distributions={distributions}
        duties={duties}
      />
    </>
  );
}
