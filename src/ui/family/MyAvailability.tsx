"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { formatDate } from "@/i18n/dates";
import { saveMyAvailabilityAction } from "@/server/duty-plans-actions";

import { useSnackbar } from "../feedback/SnackbarProvider";
import { SaveButton } from "../forms/SaveButton";
import { useUnsavedChanges } from "../forms/useUnsavedChanges";
import { m3, SHAPE } from "../theme/create-theme";

const longDay = (day: string) => formatDate(`${day}T12:00:00Z`, "EEEE d MMMM");

/**
 * « Mes disponibilités » (écran 7, story G1) : les distributions du trimestre, groupées par
 * mois, une carte par date avec un interrupteur (fiche #154). Activé (par défaut) = disponible ;
 * désactivé = indisponible, date en gris et mention « Indisponible ». On enregistre toujours
 * les indisponibilités : tout activé = disponible partout. Toute la carte est cliquable (c'est
 * l'étiquette de l'interrupteur). Après l'envoi, la réponse se relit et reste modifiable jusqu'à
 * la date limite ; ensuite, lecture seule.
 */
export function MyAvailability({
  amapSlug,
  planId,
  deadlineOn,
  phase,
  distributions,
  unavailable,
  answeredOn,
}: {
  amapSlug: string;
  planId: string;
  deadlineOn: string;
  phase: "open" | "closed";
  distributions: Array<{ id: string; date: string }>;
  unavailable: string[];
  answeredOn: string | null;
}) {
  const t = useTranslations("Family.availability");
  const showSnackbar = useSnackbar();
  const [picked, setPicked] = useState<string[]>(unavailable);
  const [answered, setAnswered] = useState(answeredOn !== null);
  const [editing, setEditing] = useState(answeredOn === null);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const late = phase === "closed";
  const editable = editing && !late;
  const deadline = longDay(deadlineOn);
  // Pas encore de réponse : tout est à envoyer, même « disponible partout ». Ensuite,
  // « Enregistrer » attend une modification (ADR 0063).
  const { dirty, markSaved } = useUnsavedChanges(new Set(picked), {
    unsaved: answeredOn === null,
  });

  // Distributions groupées par mois (« janvier 2027 »), dans l'ordre des dates.
  const months: Array<{ month: string; days: typeof distributions }> = [];
  for (const d of distributions) {
    const month = d.date.slice(0, 7);
    const group = months.at(-1);
    if (group?.month === month) group.days.push(d);
    else months.push({ month, days: [d] });
  }

  const toggle = (id: string) =>
    setPicked((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const send = () =>
    startTransition(async () => {
      const sent = picked;
      const result = await saveMyAvailabilityAction(amapSlug, { planId, distributionIds: sent });
      if (result.status === "saved") {
        markSaved(new Set(sent));
        setError(false);
        setAnswered(true);
        setEditing(false);
        showSnackbar({ message: t("sent") });
      } else {
        setError(true);
      }
    });

  const status = late
    ? { text: t("closed", { deadline }), bg: m3("surfaceContainerHighest"), fg: m3("onSurface") }
    : // En modification sans changement, la réponse enregistrée reste valable.
      answered && (!editing || !dirty)
      ? {
          text: t("saved", { deadline }),
          bg: m3("secondaryContainer"),
          fg: m3("onSecondaryContainer"),
        }
      : {
          text: t("toSend", { deadline }),
          bg: m3("tertiaryContainer"),
          fg: m3("onTertiaryContainer"),
        };

  return (
    <Stack spacing={2}>
      <Box
        role="status"
        sx={{ p: 2, borderRadius: SHAPE.medium, bgcolor: status.bg, color: status.fg }}
      >
        <Typography variant="bodyMedium">{status.text}</Typography>
      </Box>
      {error && <Alert severity="error">{t("error")}</Alert>}
      {editable && <Typography color="text.secondary">{t("intro")}</Typography>}
      {distributions.length === 0 && <Typography>{t("noDistribution")}</Typography>}

      {months.map(({ month, days }) => (
        <Box component="fieldset" key={month} sx={{ border: 0, m: 0, p: 0 }}>
          <Typography component="legend" variant="titleMedium" sx={{ mb: 1 }}>
            {formatDate(`${month}-01T12:00:00Z`, "MMMM yyyy")}
          </Typography>
          <Stack spacing={1}>
            {days.map((d) => {
              const off = picked.includes(d.id);
              const day = longDay(d.date);
              return (
                <FormControlLabel
                  key={d.id}
                  // Toute la carte est l'étiquette : un clic n'importe où bascule l'interrupteur.
                  sx={{
                    m: 0,
                    width: "100%",
                    minHeight: 56,
                    pl: 1,
                    pr: 2,
                    gap: 1,
                    borderRadius: SHAPE.medium,
                    bgcolor: m3("surfaceContainer"),
                    "& .MuiFormControlLabel-label": {
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                    },
                    "& .MuiFormControlLabel-label.Mui-disabled": { color: "inherit" },
                  }}
                  disabled={!editable}
                  control={
                    <Switch
                      checked={!off}
                      onChange={() => toggle(d.id)}
                      slotProps={{
                        input: {
                          role: "switch",
                          // Nom complet ; l'état (activé ou non) est annoncé par le rôle.
                          "aria-label": t("availableOn", { date: day }),
                        },
                      }}
                    />
                  }
                  label={
                    <>
                      <Typography
                        component="span"
                        sx={{
                          color: off ? "text.secondary" : "text.primary",
                          "&::first-letter": { textTransform: "uppercase" },
                        }}
                      >
                        {day}
                      </Typography>
                      {off && (
                        <Typography component="span" variant="labelLarge" color="text.secondary">
                          {t("unavailable")}
                        </Typography>
                      )}
                    </>
                  }
                />
              );
            })}
          </Stack>
        </Box>
      ))}

      {/* Barre du bas : l'envoi, toujours à portée de pouce (plus de compteur, fiche #154).
          Rien à faire après la date limite : pas de barre. */}
      {!late && (
        <Paper
          elevation={3}
          sx={{
            // Collée au-dessus de la barre de navigation du bas (56 px).
            position: "sticky",
            bottom: "calc(56px + env(safe-area-inset-bottom, 0px))",
            px: 2,
            py: 1.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: 2,
            bgcolor: m3("surfaceContainer"),
            zIndex: 2,
          }}
        >
          {editable && (
            <SaveButton variant="contained" onClick={send} dirty={dirty} pending={pending}>
              {answered ? t("update") : picked.length === 0 ? t("sendNone") : t("send")}
            </SaveButton>
          )}
          {!editable && !late && (
            <Button variant="outlined" onClick={() => setEditing(true)}>
              {t("edit")}
            </Button>
          )}
        </Paper>
      )}
    </Stack>
  );
}
