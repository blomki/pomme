"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { formatDate } from "@/i18n/dates";
import type { MyDuty } from "@/server/my-duties";

import { m3 } from "../theme/create-theme";

import { ContactButtons } from "./ContactButtons";

const longDay = (day: string) => formatDate(`${day}T12:00:00Z`, "EEEE d MMMM");
const hour = (time: string) => time.replace(":", " h ");

/**
 * « Mes permanences » (fiche #146, écran famille) : mes distributions de bénévole, par
 * trimestre, avec les autres bénévoles et de quoi les joindre. Pendant la période de réponse du
 * prochain trimestre, un encart mène à « Mes disponibilités ».
 */
export function MyDuties({
  amapSlug,
  place,
  quarters,
  noPlan,
  availability,
}: {
  amapSlug: string;
  place: string;
  /** Trimestres, avec leur libellé (« octobre à décembre 2026 »). */
  quarters: Array<{ quarterStart: string; label: string; duties: MyDuty[] }>;
  noPlan: boolean;
  /** Période de réponse du prochain trimestre ouverte : date limite et réponse déjà donnée. */
  availability: { quarter: string; deadlineOn: string; answered: boolean } | null;
}) {
  const t = useTranslations("Family.duties");
  const empty = quarters.every((q) => q.duties.length === 0);
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h1">{t("title")}</Typography>
        <Typography color="text.secondary">{t("intro")}</Typography>
      </Box>

      {availability && (
        <Paper
          component="section"
          aria-labelledby="mes-disponibilites"
          elevation={0}
          sx={{ p: 3, bgcolor: m3("surfaceContainer") }}
        >
          <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
            <Typography id="mes-disponibilites" variant="titleMedium" component="h2">
              {t("availabilityTitle", { quarter: availability.quarter })}
            </Typography>
            <Typography>
              {t(availability.answered ? "availabilityDone" : "availabilityTodo", {
                date: longDay(availability.deadlineOn),
              })}
            </Typography>
            <Button
              component={Link}
              nativeButton={false}
              href={`/${amapSlug}/famille/disponibilites`}
              variant={availability.answered ? "outlined" : "contained"}
            >
              {t(availability.answered ? "availabilityEdit" : "availabilityGive")}
            </Button>
          </Stack>
        </Paper>
      )}

      {empty && <Typography>{noPlan ? t("noPlan") : t("none")}</Typography>}

      {quarters
        .filter((q) => q.duties.length > 0)
        .map((q) => (
          <Box
            component="section"
            key={q.quarterStart}
            aria-labelledby={`trimestre-${q.quarterStart}`}
          >
            <Typography
              id={`trimestre-${q.quarterStart}`}
              variant="titleLarge"
              component="h2"
              sx={{ mb: 1.5, "&::first-letter": { textTransform: "uppercase" } }}
            >
              {q.label}
            </Typography>
            <Stack component="ul" spacing={2} sx={{ m: 0, p: 0, listStyle: "none" }}>
              {q.duties.map((duty) => (
                <Paper
                  component="li"
                  key={duty.distributionId}
                  elevation={0}
                  sx={{ p: 2.5, bgcolor: m3("surfaceContainer") }}
                >
                  <Typography
                    variant="titleMedium"
                    component="h3"
                    sx={{ "&::first-letter": { textTransform: "uppercase" } }}
                  >
                    {longDay(duty.date)}
                  </Typography>
                  <Typography color="text.secondary">
                    {t("when", { start: hour(duty.startTime), end: hour(duty.endTime) })}
                    {place ? ` · ${place}` : ""}
                  </Typography>
                  <Typography
                    variant="labelLarge"
                    component="p"
                    sx={{ mt: 1.5, mb: 0.5, textTransform: "uppercase", letterSpacing: "0.04em" }}
                  >
                    {t("mates")}
                  </Typography>
                  {duty.mates.length === 0 ? (
                    <Typography>{t("noMates")}</Typography>
                  ) : (
                    <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: "none" }}>
                      {duty.mates.map((mate) => (
                        <Box component="li" key={mate.name}>
                          <Typography variant="bodyLarge" component="p">
                            {mate.name}
                          </Typography>
                          {mate.links ? (
                            <ContactButtons name={mate.name} links={mate.links} />
                          ) : (
                            <Typography variant="bodySmall" component="p" color="text.secondary">
                              {t("noPhone")}
                            </Typography>
                          )}
                        </Box>
                      ))}
                    </Stack>
                  )}
                </Paper>
              ))}
            </Stack>
          </Box>
        ))}
    </Stack>
  );
}
