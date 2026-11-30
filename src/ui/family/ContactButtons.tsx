"use client";

import Call from "@mui/icons-material/CallOutlined";
import Chat from "@mui/icons-material/ChatOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useTranslations } from "next-intl";

import { visuallyHidden } from "../visually-hidden";

/**
 * « Appeler » et « Écrire sur Signal » pour une personne (ADR 0040). Le nom de la personne est
 * ajouté au nom accessible de chaque bouton : plusieurs « Appeler » de suite restent distincts
 * pour un lecteur d'écran.
 */
export function ContactButtons({
  name,
  links,
}: {
  name: string;
  links: { tel: string; signal: string };
}) {
  const t = useTranslations("Family.contacts");
  return (
    <Stack direction="row" sx={{ gap: 1, mt: 0.5, flexWrap: "wrap" }}>
      <Button size="small" variant="outlined" startIcon={<Call />} href={links.tel}>
        {t("call")}
        <Box component="span" sx={visuallyHidden}>
          {` ${name}`}
        </Box>
      </Button>
      <Button
        size="small"
        variant="outlined"
        startIcon={<Chat />}
        href={links.signal}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("signal")}
        <Box component="span" sx={visuallyHidden}>
          {` ${name} ${t("newWindow")}`}
        </Box>
      </Button>
    </Stack>
  );
}
