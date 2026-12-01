"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { formatDate } from "@/i18n/dates";
import { createMissingQuarterDistributionsAction } from "@/server/duty-plans-actions";

import { useSnackbar } from "../feedback/SnackbarProvider";

/** « février et mars 2027 » : noms des mois, puis l'année. */
export function monthsLabel(months: readonly string[]): string {
  const names = months.map((m) => formatDate(`${m}-01T12:00:00Z`, "MMMM"));
  const list =
    names.length > 1 ? `${names.slice(0, -1).join(", ")} et ${names.at(-1)}` : (names[0] ?? "");
  return `${list} ${months.at(-1)?.slice(0, 4) ?? ""}`.trim();
}

/**
 * Alerte « mois sans distribution » du prochain trimestre (fiche #158), sur « Permanences » et
 * l'écran des réponses : les amapiens ne peuvent pas donner leurs disponibilités pour ces mois.
 * Bouton pour créer les distributions manquantes au jour habituel ; sans distribution
 * habituelle réglée, lien vers « Distributions ». Rien si le trimestre est complet.
 */
export function MissingMonthsAlert({
  amapSlug,
  quarterStart,
  missing,
  configured,
}: {
  amapSlug: string;
  quarterStart: string;
  missing: string[];
  configured: boolean;
}) {
  const t = useTranslations("Admin.quarterGaps");
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const [pending, setPending] = useState(false);
  if (missing.length === 0) return null;

  const create = async () => {
    if (pending) return;
    setPending(true);
    const result = await createMissingQuarterDistributionsAction(amapSlug, quarterStart);
    setPending(false);
    if (result.status === "generated") {
      showSnackbar({ message: t("created", { count: result.created }) });
      router.refresh();
      return;
    }
    showSnackbar({
      severity: "error",
      message:
        result.status === "no_settings"
          ? t("noSettings")
          : result.status === "forbidden"
            ? t("forbidden")
            : t("error"),
    });
  };

  return (
    <Alert severity="warning" sx={{ my: 2 }}>
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <span>{t("alert", { months: monthsLabel(missing), count: missing.length })}</span>
        {configured ? (
          <Button variant="contained" onClick={() => void create()}>
            {t("create")}
          </Button>
        ) : (
          <>
            <span>{t("noSettings")}</span>
            <Button
              component={Link}
              href={`/${amapSlug}/admin/distributions`}
              nativeButton={false}
              variant="outlined"
            >
              {t("settingsLink")}
            </Button>
          </>
        )}
      </Stack>
    </Alert>
  );
}
