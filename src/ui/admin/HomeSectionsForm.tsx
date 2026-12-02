"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import {
  HOME_SECTION_KEYS,
  HOME_SECTION_LIMITS,
  type HomeSectionKey,
  type HomeSections,
} from "@/domain/home-sections";
import { ACCEPTED_IMAGE_TYPES } from "@/domain/images";
import type { SavePageProblem } from "@/server/pages";

import { m3 } from "../theme/create-theme";

/**
 * Formulaire « Sections de l'accueil » (story H5, ADR 0054), à la place du texte et de l'image
 * principale dans l'éditeur de la page d'accueil. Une case « Afficher » par section, dans l'ordre
 * de la page ; seul le bandeau a des champs à remplir, les autres sections se remplissent
 * toutes seules. Rien n'est enregistré ici : l'éditeur envoie les sections avec la page.
 */
export function HomeSectionsForm({
  value,
  onChange,
  problems,
  placeholders,
  imagesEnabled,
  uploadImage,
}: {
  value: HomeSections;
  onChange: (next: HomeSections) => void;
  problems: readonly SavePageProblem[];
  /** Ce qu'affiche le bandeau s'il reste vide : nom de l'AMAP et résumé de la page. */
  placeholders: { title: string; subtitle: string };
  imagesEnabled: boolean;
  uploadImage: (file: File) => Promise<{ url: string } | { error: string }>;
}) {
  const t = useTranslations("Admin.pages.homeSections");
  const tp = useTranslations("Admin.pages.editor.problems");
  const id = useId();
  const [imageError, setImageError] = useState<string | null>(null);
  const hero = value.hero;

  const setVisible = (key: HomeSectionKey, visible: boolean) =>
    onChange({ ...value, [key]: { ...value[key], visible } });
  const setHero = (patch: Partial<HomeSections["hero"]>) =>
    onChange({ ...value, hero: { ...hero, ...patch } });
  const problemOf = (field: string) => problems.find((p) => p.field === field);
  const helper = (field: string, fallback: string) => {
    const problem = problemOf(field);
    if (!problem) return fallback;
    return problem.problem === "invalid" ? t("imageInvalid") : tp(problem.problem);
  };

  return (
    <Paper variant="outlined" component="section" aria-labelledby={`${id}-titre`} sx={{ p: 2.5 }}>
      <Typography id={`${id}-titre`} variant="titleMedium" component="h2">
        {t("title")}
      </Typography>
      <Typography variant="bodyMedium" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
        {t("intro")}
      </Typography>
      <Stack component="ol" spacing={2} sx={{ m: 0, p: 0, listStyle: "none" }}>
        {HOME_SECTION_KEYS.map((key) => (
          <Box
            component="li"
            key={key}
            sx={{ p: 2, borderRadius: 3, bgcolor: m3("surfaceContainerLow") }}
          >
            <Typography id={`${id}-${key}`} variant="titleSmall" component="h3">
              {t(`sections.${key}.name`)}
            </Typography>
            <Typography variant="bodyMedium" color="text.secondary">
              {t(`sections.${key}.help`)}
            </Typography>
            <FormControlLabel
              control={
                <Checkbox
                  checked={value[key].visible}
                  onChange={(e) => setVisible(key, e.target.checked)}
                />
              }
              label={t("show", { section: t(`sections.${key}.name`) })}
            />
            {key === "hero" && hero.visible && (
              <Stack spacing={2} sx={{ mt: 1 }}>
                <TextField
                  label={t("heroTitle")}
                  value={hero.title}
                  placeholder={placeholders.title}
                  onChange={(e) => setHero({ title: e.target.value })}
                  error={Boolean(problemOf("heroTitle"))}
                  helperText={helper("heroTitle", t("heroTitleHelp"))}
                  slotProps={{ htmlInput: { maxLength: HOME_SECTION_LIMITS.title } }}
                />
                <TextField
                  label={t("heroSubtitle")}
                  value={hero.subtitle}
                  placeholder={placeholders.subtitle}
                  onChange={(e) => setHero({ subtitle: e.target.value })}
                  multiline
                  minRows={2}
                  error={Boolean(problemOf("heroSubtitle"))}
                  helperText={helper("heroSubtitle", t("heroSubtitleHelp"))}
                  slotProps={{ htmlInput: { maxLength: HOME_SECTION_LIMITS.subtitle } }}
                />
                {(imageError || problemOf("heroImageUrl")) && (
                  <Alert severity="error">{imageError ?? t("imageInvalid")}</Alert>
                )}
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  sx={{ gap: 2, alignItems: "flex-start" }}
                >
                  <Box
                    sx={{
                      width: 160,
                      height: 120,
                      flexShrink: 0,
                      borderRadius: 2,
                      overflow: "hidden",
                      bgcolor: m3("surfaceContainerHigh"),
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    {hero.imageUrl ? (
                      <Box
                        component="img"
                        src={hero.imageUrl}
                        alt=""
                        sx={{ width: "100%", height: "100%", objectFit: "contain" }}
                      />
                    ) : (
                      <Typography variant="bodySmall" color="text.secondary">
                        {t("noImage")}
                      </Typography>
                    )}
                  </Box>
                  <Stack spacing={1.5} sx={{ flex: 1, width: "100%" }}>
                    <Box>
                      <FormLabel
                        htmlFor={`${id}-illustration`}
                        sx={{ display: "block", mb: 0.5, color: "text.primary" }}
                      >
                        {hero.imageUrl ? t("replaceImage") : t("chooseImage")}
                      </FormLabel>
                      <Box
                        component="input"
                        id={`${id}-illustration`}
                        type="file"
                        accept={ACCEPTED_IMAGE_TYPES.join(",")}
                        disabled={!imagesEnabled}
                        onChange={async (e: React.ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const result = await uploadImage(file);
                          if ("error" in result) setImageError(result.error);
                          else {
                            setImageError(null);
                            setHero({ imageUrl: result.url });
                          }
                        }}
                        sx={{ font: "inherit", maxWidth: "100%" }}
                      />
                    </Box>
                    {hero.imageUrl && (
                      <>
                        <TextField
                          label={t("imageAlt")}
                          value={hero.imageAlt}
                          onChange={(e) => setHero({ imageAlt: e.target.value })}
                          error={Boolean(problemOf("heroImageAlt"))}
                          helperText={helper("heroImageAlt", t("imageAltHelp"))}
                          size="small"
                          slotProps={{ htmlInput: { maxLength: HOME_SECTION_LIMITS.imageAlt } }}
                        />
                        <Box>
                          <Button
                            color="error"
                            onClick={() => setHero({ imageUrl: null, imageAlt: "" })}
                          >
                            {t("removeImage")}
                          </Button>
                        </Box>
                      </>
                    )}
                  </Stack>
                </Stack>
              </Stack>
            )}
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}
