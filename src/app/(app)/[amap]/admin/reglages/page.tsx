import { getTranslations } from "next-intl/server";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { getAmapParameters, getAmapSettings } from "@/server/amap-settings";
import { requireAmapAdminPage } from "@/server/auth/guards";
import { getFileStore } from "@/server/files/storage";
import { AmapSettingsForm } from "@/ui/admin/AmapSettingsForm";
import { ParametersCard } from "@/ui/admin/ParametersCard";
import { LinkButton } from "@/ui/navigation/LinkButton";
import { PageBanner } from "@/ui/layout/PageBanner";

type Props = { params: Promise<{ amap: string }> };

// /<amap>/admin/reglages : réglages de l'AMAP (story A4), réservés à ses administrateurs :
// identité et apparence. Les autres paramètres se règlent sur la page de leur thème (ADR 0051).
export default async function AmapSettingsPage({ params }: Props) {
  const { amap: slug } = await params;
  const { ctx } = await requireAmapAdminPage(slug);
  const { settings, parameters } = await withAmapContext(getDatabase(), ctx, async (tx, c) => ({
    settings: await getAmapSettings(tx, c),
    parameters: await getAmapParameters(tx, c),
  }));
  const t = await getTranslations("Admin.settings");
  return (
    <>
      <PageBanner title={t("title")}>{t("intro")}</PageBanner>
      {/* Reprise des données (story K1) : utile une fois, en quittant AmapJ. */}
      <LinkButton href={`/${slug}/admin/reprise`} variant="outlined" sx={{ mb: 3 }}>
        {t("importLink")}
      </LinkButton>
      <AmapSettingsForm
        amapSlug={slug}
        settings={settings}
        storageEnabled={getFileStore() !== null}
      />
      {/* Provisoire : ces deux paramètres rejoindront la page « Permanences » (fiche #143). */}
      <ParametersCard
        amapSlug={slug}
        topic="duties"
        keys={["volunteersPerDistribution", "experiencedThreshold"]}
        values={parameters}
      />
    </>
  );
}
