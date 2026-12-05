"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";

import { AMAP_PARAMETER_BOUNDS, type AmapParameter } from "@/domain/amap-settings";
import { saveAmapParametersAction } from "@/server/amap-settings-actions";

import { useSnackbar } from "../feedback/SnackbarProvider";
import { SaveButton } from "../forms/SaveButton";
import { useUnsavedChanges } from "../forms/useUnsavedChanges";

/** Thème de la page qui accueille l'encart : il donne son titre (« Réglages des commandes »). */
export type ParametersTopic = "orders" | "households" | "duties";

/**
 * Encart « Réglages de … » : quelques paramètres de l'AMAP, réglés sur la page du thème où ils
 * agissent plutôt que dans une page « Réglages » fourre-tout (ADR 0051). Le rappel avant la
 * clôture se règle ainsi sur la page Commandes, l'alerte de fin d'adhésion sur la page Foyers.
 * N'envoie que ses propres paramètres : les autres gardent leur valeur.
 */
export function ParametersCard({
  amapSlug,
  topic,
  keys,
  values,
}: {
  amapSlug: string;
  topic: ParametersTopic;
  keys: readonly AmapParameter[];
  /** Valeurs enregistrées (valeurs par défaut comprises). */
  values: Record<AmapParameter, number>;
}) {
  const t = useTranslations("Admin.parameters");
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const titleId = useId();
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(keys.map((key) => [key, String(values[key])])),
  );
  const [invalid, setInvalid] = useState<AmapParameter[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const { dirty, markSaved } = useUnsavedChanges(draft);

  // Pendant l'envoi, le bouton reste focalisable (`SaveButton`, ADR 0063) : un bouton
  // désactivé perdrait le focus au clavier.
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || !dirty) return;
    setPending(true);
    const sent = draft;
    const result = await saveAmapParametersAction(amapSlug, sent);
    setPending(false);
    if (result.status === "saved") {
      markSaved(sent);
      setInvalid([]);
      setSummary(null);
      showSnackbar({ message: t("saved", { count: keys.length }) });
      router.refresh();
      return;
    }
    setInvalid(result.status === "invalid" ? result.problems.map((p) => p.field) : []);
    setSummary(result.status === "forbidden" ? t("forbidden") : t("fixErrors"));
    requestAnimationFrame(() => summaryRef.current?.focus());
  };

  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby={titleId}
      sx={{ p: 3, mt: 4, maxWidth: 820 }}
    >
      <Typography id={titleId} variant="titleLarge" component="h2" sx={{ mb: 2 }}>
        {t(`titles.${topic}`)}
      </Typography>
      <Box component="form" onSubmit={(e) => void submit(e)} noValidate>
        <Stack spacing={2.5}>
          {summary && (
            <Alert severity="error" ref={summaryRef} tabIndex={-1}>
              {summary}
            </Alert>
          )}
          {keys.map((key) => (
            <TextField
              key={key}
              id={`parametre-${key}`}
              name={key}
              type="number"
              label={t(`label.${key}`)}
              required
              value={draft[key] ?? ""}
              onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
              error={invalid.includes(key)}
              helperText={
                invalid.includes(key) ? t("range", AMAP_PARAMETER_BOUNDS[key]) : t(`help.${key}`)
              }
              slotProps={{
                htmlInput: {
                  min: AMAP_PARAMETER_BOUNDS[key].min,
                  max: AMAP_PARAMETER_BOUNDS[key].max,
                },
              }}
              sx={{ maxWidth: 360 }}
            />
          ))}
          <Box>
            <SaveButton type="submit" variant="outlined" dirty={dirty} pending={pending}>
              {t("save", { count: keys.length })}
            </SaveButton>
          </Box>
        </Stack>
      </Box>
    </Paper>
  );
}
