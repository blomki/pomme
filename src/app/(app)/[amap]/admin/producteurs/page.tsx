import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { getTranslations } from "next-intl/server";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { requireAmapAdminPage } from "@/server/auth/guards";
import { listAmapProducers, listArchivedProducers } from "@/server/producers";
import { ArchivedProducersList } from "@/ui/admin/ArchivedProducersList";
import { ProducersTable } from "@/ui/admin/ProducersTable";
import { LinkButton } from "@/ui/navigation/LinkButton";
import { PageBanner } from "@/ui/layout/PageBanner";

type Props = {
  params: Promise<{ amap: string }>;
  searchParams: Promise<{ archives?: string }>;
};

// [domaine]/<amap>/admin/producteurs : producteurs et référents (story C1, écran A4) ;
// ?archives=1 : producteurs archivés, à rétablir (fiche #189), comme pour les foyers.
export default async function ProducersPage({ params, searchParams }: Props) {
  const { amap: slug } = await params;
  const archived = (await searchParams).archives === "1";
  const { ctx } = await requireAmapAdminPage(slug);
  const t = await getTranslations("Admin.producers");
  const tb = await getTranslations("Banners");
  const base = `/${slug}/admin/producteurs`;

  if (archived) {
    const producers = await withAmapContext(getDatabase(), ctx, (tx, c) =>
      listArchivedProducers(tx, c),
    );
    return (
      <>
        <PageBanner title={t("archived.title")}>{t("archived.intro")}</PageBanner>
        <Typography variant="titleMedium" component="p" sx={{ mb: 2 }}>
          {t("archived.count", { count: producers.length })}
        </Typography>
        <ArchivedProducersList amapSlug={slug} producers={producers} />
        <LinkButton href={base} sx={{ mt: 3 }}>
          {t("archived.showActive")}
        </LinkButton>
      </>
    );
  }

  const producers = await withAmapContext(getDatabase(), ctx, (tx, c) => listAmapProducers(tx, c));
  return (
    <>
      <PageBanner title={t("title")}>{tb("adminProducers")}</PageBanner>
      <Stack
        direction="row"
        spacing={2}
        sx={{ mb: 3, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}
      >
        <LinkButton href={`${base}/nouveau`} variant="contained">
          {t("add")}
        </LinkButton>
      </Stack>
      <ProducersTable amapSlug={slug} producers={producers} />
      <Typography variant="bodySmall" component="p" sx={{ mt: 2, color: "text.secondary" }}>
        {t("note")}
      </Typography>
      <LinkButton href={`${base}?archives=1`} sx={{ mt: 3 }}>
        {t("archived.show")}
      </LinkButton>
    </>
  );
}
