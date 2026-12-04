"use client";

import ArchiveOutlined from "@mui/icons-material/ArchiveOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { ArchiveBlocker } from "@/domain/producer-archive";
import { archiveProducerAction, restoreProducerAction } from "@/server/producers-actions";

import { ConfirmDialog } from "../feedback/ConfirmDialog";
import { useSnackbar } from "../feedback/SnackbarProvider";

/**
 * « Archiver ce producteur » (fiche #189, ADR 0058), en bas de sa fiche : confirmation qui dit
 * ce qui change, puis retour à la liste avec « Annuler » dans le message. Refusé tant qu'il reste
 * des commandes à distribuer ou des chèques à remettre : la raison s'affiche sous le bouton.
 */
export function ProducerArchiveSection({
  amapSlug,
  producer,
}: {
  amapSlug: string;
  producer: { id: string; name: string };
}) {
  const t = useTranslations("Admin.producerForm.archive");
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockers, setBlockers] = useState<ArchiveBlocker[]>([]);
  const listPath = `/${amapSlug}/admin/producteurs`;

  const restore = async () => {
    const result = await restoreProducerAction(amapSlug, { amapProducerId: producer.id });
    if (result.status === "restored") {
      showSnackbar({ message: t("restored", { name: producer.name }) });
      router.push(`${listPath}/${producer.id}`);
    } else {
      showSnackbar({ message: t("error"), severity: "error" });
    }
  };

  const archive = async () => {
    setPending(true);
    setError(null);
    const result = await archiveProducerAction(amapSlug, { amapProducerId: producer.id });
    setPending(false);
    if (result.status === "archived") {
      setOpen(false);
      showSnackbar({
        message: t("archived", { name: producer.name }),
        onUndo: () => void restore(),
      });
      router.push(listPath);
      return;
    }
    if (result.status === "blocked") {
      setOpen(false);
      setBlockers(result.blockers);
      return;
    }
    setError(t("error"));
  };

  return (
    <Box component="section" aria-labelledby="archive-title">
      <Typography id="archive-title" variant="h2" sx={{ mb: 1 }}>
        {t("title")}
      </Typography>
      <Typography sx={{ mb: 2 }}>{t("intro")}</Typography>
      <div role="status" aria-live="polite">
        {blockers.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography component="p" variant="bodyMedium" sx={{ fontWeight: 700 }}>
              {t("blocked", { name: producer.name })}
            </Typography>
            <Box component="ul" sx={{ my: 0.5, pl: 2.5 }}>
              {blockers.map((blocker) => (
                <li key={blocker.kind}>{t(blocker.kind, { count: blocker.count })}</li>
              ))}
            </Box>
            {t("blockedHelp")}
          </Alert>
        )}
      </div>
      <Button
        variant="outlined"
        color="error"
        startIcon={<ArchiveOutlined />}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {t("button")}
      </Button>
      <ConfirmDialog
        open={open}
        icon={<ArchiveOutlined />}
        title={t("confirmTitle", { name: producer.name })}
        confirmLabel={t("confirm")}
        cancelLabel={t("cancel")}
        onConfirm={() => void archive()}
        onClose={() => setOpen(false)}
        pending={pending}
        destructive
        error={error}
      >
        {t("confirmBody", { name: producer.name })}
      </ConfirmDialog>
    </Box>
  );
}
