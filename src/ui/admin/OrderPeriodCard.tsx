"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";

import type { OrderPeriodView } from "@/server/order-periods";

import { useOrderPeriodTexts } from "./OrderPeriodBanner";

/**
 * Card « Commandes de [mois] » du tableau de bord (écran A1, #172) : un résumé compact, à côté
 * de la card « Adhésions ». Pourquoi aucune action ici ? Fixer les dates, relancer, clôturer ou
 * rouvrir se font sur la page Commandes, à un seul endroit : le tableau de bord reste lisible et
 * l'admin trouve toujours ces actions au même endroit.
 */
export function OrderPeriodCard({
  amapSlug,
  period,
}: {
  amapSlug: string;
  period: OrderPeriodView;
}) {
  const t = useTranslations("Admin.ordersPage");
  const { title, summary, progress } = useOrderPeriodTexts(period);
  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby="commandes-du-mois"
      sx={{ p: 2.5, height: "100%", display: "flex", flexDirection: "column" }}
    >
      <Typography
        id="commandes-du-mois"
        variant="titleSmall"
        component="h2"
        color="text.secondary"
        sx={{ "&::first-letter": { textTransform: "uppercase" } }}
      >
        {title}
      </Typography>
      {/* Le chiffre qui compte en premier, comme pour les adhésions ; sinon l'état. */}
      <Typography variant="headlineSmall" component="p" sx={{ my: 0.5 }}>
        {progress ?? summary}
      </Typography>
      {progress && <Typography sx={{ color: "text.secondary" }}>{summary}</Typography>}
      <Box sx={{ mt: "auto", pt: 1.5 }}>
        <Button
          // Des dates à fixer : l'action attendue est mise en avant.
          variant={period.status === "none" ? "contained" : "outlined"}
          component={Link}
          href={`/${amapSlug}/admin/commandes`}
          nativeButton={false}
        >
          {t("manage")}
        </Button>
      </Box>
    </Paper>
  );
}
