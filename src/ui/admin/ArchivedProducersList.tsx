"use client";

import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { formatDate } from "@/i18n/dates";
import type { ArchivedProducer } from "@/server/producers";
import { restoreProducerAction } from "@/server/producers-actions";

import { useSnackbar } from "../feedback/SnackbarProvider";

/**
 * « Producteurs archivés » (fiche #189) : chacun avec sa date d'archivage et « Rétablir », qui le
 * remet dans la liste avec ses référents d'avant.
 */
export function ArchivedProducersList({
  amapSlug,
  producers,
}: {
  amapSlug: string;
  producers: ArchivedProducer[];
}) {
  const t = useTranslations("Admin.producers.archived");
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const [pending, setPending] = useState<string | null>(null);

  const restore = async (item: ArchivedProducer) => {
    if (pending) return;
    setPending(item.id);
    const result = await restoreProducerAction(amapSlug, { amapProducerId: item.id });
    setPending(null);
    if (result.status === "restored") {
      showSnackbar({ message: t("restored", { name: item.name }) });
      router.refresh();
    } else {
      showSnackbar({ message: t("error"), severity: "error" });
    }
  };

  if (producers.length === 0) return <Typography>{t("empty")}</Typography>;
  return (
    <Paper variant="outlined" component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
      {producers.map((item, i) => (
        <Stack
          component="li"
          key={item.id}
          direction={{ xs: "column", sm: "row" }}
          spacing={{ xs: 1, sm: 2 }}
          sx={{
            alignItems: { sm: "center" },
            px: 2,
            py: 1.5,
            borderTop: i === 0 ? 0 : 1,
            borderColor: "divider",
          }}
        >
          <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="titleSmall" component="p">
              {item.name}
            </Typography>
            <Typography variant="bodySmall" sx={{ color: "text.secondary" }}>
              {[item.category, t("since", { date: formatDate(item.archivedAt, "d MMMM yyyy") })]
                .filter(Boolean)
                .join(" · ")}
            </Typography>
          </Stack>
          <Button
            variant="outlined"
            onClick={() => void restore(item)}
            aria-label={t("restoreOf", { name: item.name })}
            sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}
          >
            {t("restore")}
          </Button>
        </Stack>
      ))}
    </Paper>
  );
}
