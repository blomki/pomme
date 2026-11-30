"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { HouseholdView } from "@/server/households";
import { anonymizeHouseholdAction } from "@/server/households-actions";
import { useSnackbar } from "../feedback/SnackbarProvider";

/**
 * Onglet « Données personnelles » de la fiche d'un foyer (RGPD, ADR 0010) : export des données
 * du foyer et anonymisation, irréversible, après confirmation.
 */
export function HouseholdPrivacy({
  amapSlug,
  household,
}: {
  amapSlug: string;
  household: HouseholdView;
}) {
  const t = useTranslations("Admin.household");
  const anonymized = household.anonymizedAt !== null;
  const [anonymizing, setAnonymizing] = useState(false);
  return (
    <>
      {!anonymized && (
        <Box component="section" aria-labelledby="privacy-title" sx={{ maxWidth: 720 }}>
          <Typography id="privacy-title" variant="h2" sx={{ mb: 1 }}>
            {t("privacyTitle")}
          </Typography>
          <Typography sx={{ mb: 2 }}>{t("privacyIntro")}</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            {/* Lien de téléchargement (fichier JSON), pas une navigation Next. */}
            <Button
              variant="outlined"
              component="a"
              href={`/${amapSlug}/admin/foyers/${household.id}/export`}
              download
              nativeButton={false}
            >
              {t("export")}
            </Button>
            <Button variant="outlined" color="error" onClick={() => setAnonymizing(true)}>
              {t("anonymize")}
            </Button>
          </Stack>
        </Box>
      )}
      {anonymizing && (
        <AnonymizeDialog
          amapSlug={amapSlug}
          household={household}
          onClose={() => setAnonymizing(false)}
        />
      )}
    </>
  );
}

/**
 * Confirmation de l'anonymisation (irréversible) : on explique ce qui va disparaître, et
 * l'administrateur retape le nom du foyer. Pas d'« Annuler » après coup : c'est définitif.
 */
function AnonymizeDialog({
  amapSlug,
  household,
  onClose,
}: {
  amapSlug: string;
  household: HouseholdView;
  onClose: () => void;
}) {
  const t = useTranslations("Admin.anonymize");
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    const result = await anonymizeHouseholdAction({
      amap: amapSlug,
      householdId: household.id,
      confirmName: typed,
    });
    setPending(false);
    if (result.status === "anonymized") {
      showSnackbar({ message: t("done") });
      router.push(`/${amapSlug}/admin/foyers`);
      return;
    }
    setProblem(result.status === "confirmation" ? t("wrongName") : t("error"));
  };

  return (
    <Dialog open onClose={onClose} aria-labelledby="anonymize-title" fullWidth maxWidth="sm">
      <form onSubmit={(e) => void submit(e)} noValidate>
        <DialogTitle id="anonymize-title">{t("title", { name: household.name })}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 1 }}>{t("intro")}</DialogContentText>
          <Box component="ul" sx={{ mt: 0, mb: 2, pl: 3 }}>
            <li>{t("effectHousehold")}</li>
            <li>{t("effectAccounts")}</li>
            <li>{t("effectOtherAmap")}</li>
            <li>{t("effectHistory")}</li>
          </Box>
          <DialogContentText sx={{ mb: 2 }}>{t("exportFirst")}</DialogContentText>
          <TextField
            label={t("confirmLabel", { name: household.name })}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            required
            fullWidth
            error={problem !== null}
            helperText={problem ?? " "}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <Button type="submit" variant="contained" color="error" disabled={pending}>
            {t("confirm")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
