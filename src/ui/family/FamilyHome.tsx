"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MuiLink from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { formatEuros } from "@/domain/catalog";
import type { MembershipState } from "@/domain/memberships";
import { formatDate } from "@/i18n/dates";
import type { HomePeriodView, NextDistribution } from "@/server/family-home";

import { m3 } from "../theme/create-theme";
import { visuallyHidden } from "../visually-hidden";

const monthName = (month: string) => formatDate(`${month}-01T12:00:00Z`, "MMMM");
const longDay = (day: string) => formatDate(`${day}T12:00:00Z`, "EEEE d MMMM");

/**
 * Accueil de la famille (écran 1, story D6) : où en est la commande du mois (ouverte sans
 * commande, ouverte avec commande, clôturée), prochaine distribution avec ce que le foyer y
 * retire, rappel d'adhésion.
 */
export function FamilyHome({
  amapSlug,
  title,
  membership,
  period,
  nextDistribution,
  duty = null,
  myDuty = null,
}: {
  amapSlug: string;
  title: string;
  membership: MembershipState;
  period: HomePeriodView | null;
  nextDistribution: NextDistribution | null;
  /** Carte « Permanences » (story G1), pendant la période de réponse seulement. */
  duty?: DutyCardView | null;
  /**
   * Carte « Ma prochaine permanence » (fiche #146), dès qu'un planning est envoyé ; duty: null
   * quand aucune permanence n'est prévue pour la personne.
   */
  myDuty?: { duty: NextDutyView | null } | null;
}) {
  const t = useTranslations("Family.home");
  const base = `/${amapSlug}/famille`;

  return (
    <Stack spacing={3}>
      {/* Titre pour les lecteurs d'écran : à l'œil, la barre du haut nomme déjà l'AMAP. */}
      <Typography variant="h1" sx={visuallyHidden}>
        {title}
      </Typography>

      {membership.status === "expiring" && membership.date && (
        <Alert severity="warning">
          {t("membershipExpiring", { date: longDay(membership.date) })}
        </Alert>
      )}
      {membership.status !== "active" && membership.status !== "expiring" && (
        <Alert severity="warning">{t("membershipEnded")}</Alert>
      )}

      <PeriodCard base={base} period={period} />

      {myDuty && <NextDutyCard base={base} duty={myDuty.duty} />}

      {duty && <DutyCard base={base} duty={duty} />}

      {nextDistribution && (
        <Paper
          component="section"
          aria-labelledby="prochaine-distribution"
          elevation={0}
          sx={{ p: 3, bgcolor: m3("surfaceContainer") }}
        >
          <Stack spacing={1.5}>
            <Box>
              <Typography id="prochaine-distribution" variant="titleLarge" component="h2">
                {t("nextDistribution")}
              </Typography>
              <Typography color="text.secondary">
                {t("nextWhen", {
                  date: longDay(nextDistribution.date),
                  start: nextDistribution.startTime.replace(":", " h "),
                  end: nextDistribution.endTime.replace(":", " h "),
                })}
              </Typography>
              {nextDistribution.place && (
                <Typography color="text.secondary">{nextDistribution.place}</Typography>
              )}
            </Box>
            {nextDistribution.lines.length === 0 ? (
              <Typography>{t("nothingToCollect")}</Typography>
            ) : (
              <Stack component="ul" spacing={0.5} sx={{ listStyle: "none", m: 0, p: 0 }}>
                {nextDistribution.lines.map((line) => (
                  <Stack
                    component="li"
                    key={`${line.producer}-${line.product}`}
                    direction="row"
                    sx={{ justifyContent: "space-between", gap: 2 }}
                  >
                    <span>{t("line", { product: line.product, quantity: line.quantity })}</span>
                    <Typography component="span" color="text.secondary" sx={{ textAlign: "right" }}>
                      {line.producer}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            )}
            <Typography>
              {t("report")}{" "}
              <MuiLink component={Link} href={`${base}/signalement`}>
                {t("reportLink")}
              </MuiLink>
            </Typography>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}

export type DutyCardView = {
  /** Trimestre en toutes lettres (« janvier à mars 2027 »). */
  quarter: string;
  deadlineOn: string;
  distributionCount: number;
  answered: boolean;
  unavailableCount: number;
};

export type NextDutyView = {
  date: string;
  startTime: string;
  endTime: string;
  /** Noms des autres bénévoles de cette distribution. */
  mates: string[];
};

/** Carte « Ma prochaine permanence » : la date, les autres bénévoles, et le lien vers toutes. */
function NextDutyCard({ base, duty }: { base: string; duty: NextDutyView | null }) {
  const t = useTranslations("Family.home");
  return (
    <Paper
      component="section"
      aria-labelledby="ma-permanence"
      elevation={0}
      sx={{ p: 3, bgcolor: m3("surfaceContainer") }}
    >
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <Typography
          variant="labelLarge"
          sx={{ textTransform: "uppercase", letterSpacing: "0.04em" }}
        >
          {t("nextDutyLabel")}
        </Typography>
        <Typography
          id="ma-permanence"
          variant="titleLarge"
          component="h2"
          sx={{ "&::first-letter": { textTransform: "uppercase" } }}
        >
          {duty ? longDay(duty.date) : t("nextDutyNone")}
        </Typography>
        {duty && (
          <Typography>
            {t("nextDutyWhen", {
              start: duty.startTime.replace(":", " h "),
              end: duty.endTime.replace(":", " h "),
            })}{" "}
            {duty.mates.length > 0
              ? t("nextDutyWith", { names: duty.mates.join(", ") })
              : t("nextDutyAlone")}
          </Typography>
        )}
        <Button
          component={Link}
          nativeButton={false}
          href={`${base}/permanences`}
          variant="outlined"
        >
          {t("nextDutyButton")}
        </Button>
      </Stack>
    </Paper>
  );
}

/** Carte « Permanences » : disponibilités du trimestre à renseigner, ou réponse enregistrée. */
function DutyCard({ base, duty }: { base: string; duty: DutyCardView }) {
  const t = useTranslations("Family.home");
  const date = longDay(duty.deadlineOn);
  return (
    <Paper
      component="section"
      aria-labelledby="permanences"
      elevation={0}
      sx={{ p: 3, bgcolor: m3("surfaceContainer") }}
    >
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <Typography
          variant="labelLarge"
          sx={{ textTransform: "uppercase", letterSpacing: "0.04em" }}
        >
          {duty.answered ? t("dutyDoneLabel") : t("dutyTodoLabel", { date })}
        </Typography>
        <Typography id="permanences" variant="titleLarge" component="h2">
          {t("dutyTitle", { quarter: duty.quarter })}
        </Typography>
        <Typography>
          {duty.answered
            ? t("dutyDoneText", { count: duty.unavailableCount, date })
            : t("dutyTodoText", { count: duty.distributionCount })}
        </Typography>
        <Button
          component={Link}
          nativeButton={false}
          href={`${base}/disponibilites`}
          variant={duty.answered ? "outlined" : "contained"}
        >
          {duty.answered ? t("dutyDoneButton") : t("dutyTodoButton")}
        </Button>
      </Stack>
    </Paper>
  );
}

/** Carte de la commande du mois, selon l'état de la période. */
function PeriodCard({ base, period }: { base: string; period: HomePeriodView | null }) {
  const t = useTranslations("Family.home");
  if (!period) return <Typography>{t("noPeriod")}</Typography>;

  const month = monthName(period.month);
  let label: string;
  let title: string;
  let text: string;
  let actions: React.ReactNode;

  if (period.phase === "open" && period.chequeCount === 0) {
    label = t("openLabel", { date: longDay(period.closesOn) });
    title = t("openEmptyTitle", { month });
    text = t("openEmptyText", { treated: period.treated, count: period.producerCount });
    actions = (
      <Button variant="contained" component={Link} nativeButton={false} href={`${base}/commande`}>
        {t("order")}
      </Button>
    );
  } else if (period.phase === "open") {
    label = t("openLabel", { date: longDay(period.closesOn) });
    title = t("openOrderedTitle", { month });
    text = t("openOrderedText", {
      count: period.chequeCount,
      total: formatEuros(period.totalCents),
      date: longDay(period.closesOn),
    });
    actions = (
      <>
        <Button variant="contained" component={Link} nativeButton={false} href={`${base}/commande`}>
          {t("editOrder")}
        </Button>
        <Button
          variant="outlined"
          component={Link}
          nativeButton={false}
          href={`${base}/commande/recapitulatif`}
        >
          {t("chequeList")}
        </Button>
      </>
    );
  } else if (period.phase === "closed") {
    label = t("closedLabel");
    title = t("closedTitle", { month });
    text = [
      t("closedText", { count: period.chequeCount, total: formatEuros(period.totalCents) }),
      period.chequeCount === 0
        ? ""
        : period.handOverOn
          ? t("closedHandOver", { date: longDay(period.handOverOn) })
          : t("closedHandOverUnknown"),
    ]
      .filter(Boolean)
      .join(" ");
    actions =
      period.chequeCount > 0 ? (
        <Button variant="contained" component={Link} nativeButton={false} href={`${base}/cheques`}>
          {t("chequeList")}
        </Button>
      ) : null;
  } else {
    label = t("scheduledLabel");
    title = t("scheduledTitle", { month });
    text = t("scheduledText", { date: longDay(period.opensOn) });
    actions = null;
  }

  return (
    <Paper
      component="section"
      aria-labelledby="commande-du-mois"
      elevation={0}
      sx={{ p: 3, bgcolor: m3("primaryContainer"), color: m3("onPrimaryContainer") }}
    >
      <Stack spacing={1.5}>
        <Typography
          variant="labelLarge"
          sx={{ textTransform: "uppercase", letterSpacing: "0.04em" }}
        >
          {label}
        </Typography>
        <Typography id="commande-du-mois" variant="headlineSmall" component="h2">
          {title}
        </Typography>
        <Typography>{text}</Typography>
        {actions && (
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
            {actions}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
