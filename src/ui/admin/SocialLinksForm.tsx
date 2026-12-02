"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import {
  MAX_SOCIAL_LINK_LENGTH,
  SOCIAL_NETWORKS,
  type SocialLinksProblem,
  type SocialNetwork,
} from "@/domain/social-links";
import { saveSocialLinksAction } from "@/server/amap-settings-actions";

import { useSnackbar } from "../feedback/SnackbarProvider";

/**
 * Encart « Réseaux sociaux » des réglages (story H6) : trois adresses facultatives, affichées en
 * icônes dans le pied de page du site public. Une adresse vide n'affiche pas d'icône.
 */
export function SocialLinksForm({
  amapSlug,
  links,
}: {
  amapSlug: string;
  links: Record<SocialNetwork, string>;
}) {
  const t = useTranslations("Admin.settings.social");
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const id = useId();
  const [values, setValues] = useState(links);
  const [problems, setProblems] = useState<SocialLinksProblem[]>([]);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const result = await saveSocialLinksAction(amapSlug, values);
    setPending(false);
    if (result.status === "saved") {
      setProblems([]);
      showSnackbar({ message: t("saved") });
      router.refresh();
      return;
    }
    if (result.status === "forbidden") {
      showSnackbar({ message: t("forbidden"), severity: "error" });
      return;
    }
    setProblems(result.problems);
  };

  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby={`${id}-titre`}
      sx={{ p: 2.5, mt: 3 }}
    >
      <Typography id={`${id}-titre`} variant="titleMedium" component="h2">
        {t("title")}
      </Typography>
      <Typography variant="bodyMedium" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
        {t("intro")}
      </Typography>
      <Box component="form" onSubmit={(e) => void submit(e)} noValidate>
        <Stack spacing={2} sx={{ maxWidth: 560 }}>
          {SOCIAL_NETWORKS.map((network) => {
            const problem = problems.find((p) => p.field === network);
            return (
              <TextField
                key={network}
                label={t(`networks.${network}`)}
                type="url"
                value={values[network]}
                onChange={(e) => setValues((v) => ({ ...v, [network]: e.target.value }))}
                placeholder={t(`placeholders.${network}`)}
                error={Boolean(problem)}
                helperText={
                  problem
                    ? t(`problems.${problem.problem}`, { network: t(`networks.${network}`) })
                    : undefined
                }
                slotProps={{ htmlInput: { maxLength: MAX_SOCIAL_LINK_LENGTH } }}
              />
            );
          })}
          <Box>
            <Button type="submit" variant="contained">
              {t("save")}
            </Button>
          </Box>
        </Stack>
      </Box>
    </Paper>
  );
}
