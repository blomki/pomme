"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";

import {
  HOME_SECTION_LIMITS,
  type HomeSectionKey,
  type HomeSections,
  type HomeSectionsProblem,
} from "@/domain/home-sections";
import { ACCEPTED_IMAGE_TYPES } from "@/domain/images";

import { m3, SHAPE } from "../theme/create-theme";

/**
 * Formulaire des sections de l'accueil (fiche #174, ADR 0054), à la place du texte de la page :
 * un interrupteur « Afficher » par section, et les champs du bandeau. Le billet, la
 * distribution et les producteurs se remplissent tout seuls.
 */
export function HomeSectionsFields({
  value,
  onChange,
  problems,
  onUploadImage,
  imagesEnabled,
  disabled,
}: {
  value: HomeSections;
  onChange: (next: HomeSections) => void;
  problems: Array<{ field: string; problem: string }>;
  onUploadImage: (file: File) => Promise<{ url: string } | { error: string }>;
  imagesEnabled: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("Admin.pages.editor.sections");
  const te = useTranslations("Admin.pages.editor");
  const id = useId();
  const [imageError, setImageError] = useState<string | null>(null);
  const hero = value.hero;

  const setVisible = (key: HomeSectionKey, visible: boolean) =>
    onChange({ ...value, [key]: { ...value[key], visible } });
  const setHero = (patch: Partial<HomeSections["hero"]>) =>
    onChange({ ...value, hero: { ...hero, ...patch } });
  const problemOf = (field: HomeSectionsProblem["field"]) =>
    problems.find((p) => p.field === field);
  const helper = (field: HomeSectionsProblem["field"], fallback: string) => {
    const problem = problemOf(field);
    if (!problem) return fallback;
    return problem.problem === "invalid"
      ? te("problems.invalid_image")
      : te(`problems.${problem.problem}`);
  };

  return (
    <Box component="section" aria-labelledby={`${id}-sections`}>
      <Typography id={`${id}-sections`} variant="titleMedium" component="h2">
        {t("title")}
      </Typography>
      <Typography variant="bodyMedium" color="text.secondary" sx={{ mb: 2 }}>
        {t("intro")}
      </Typography>
      <Stack spacing={2}>
        <SectionCard
          title={t("hero")}
          visible={hero.visible}
          onVisibleChange={(v) => setVisible("hero", v)}
          disabled={disabled}
        >
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label={t("heroTitle")}
              value={hero.title}
              onChange={(e) => setHero({ title: e.target.value })}
              error={Boolean(problemOf("heroTitle"))}
              helperText={helper("heroTitle", t("heroTitleHelp"))}
              slotProps={{ htmlInput: { maxLength: HOME_SECTION_LIMITS.heroTitle } }}
            />
            <TextField
              label={t("heroSubtitle")}
              value={hero.subtitle}
              onChange={(e) => setHero({ subtitle: e.target.value })}
              multiline
              minRows={2}
              error={Boolean(problemOf("heroSubtitle"))}
              helperText={helper("heroSubtitle", t("heroSubtitleHelp"))}
              slotProps={{ htmlInput: { maxLength: HOME_SECTION_LIMITS.heroSubtitle } }}
            />
            <Box>
              {(imageError || problemOf("heroImageUrl")) && (
                <Alert severity="error" sx={{ mb: 1 }}>
                  {imageError ?? te("problems.invalid_image")}
                </Alert>
              )}
              <Stack
                direction={{ xs: "column", sm: "row" }}
                sx={{ gap: 2, alignItems: "flex-start" }}
              >
                <Box
                  sx={{
                    width: 140,
                    height: 140,
                    flexShrink: 0,
                    borderRadius: SHAPE.medium,
                    overflow: "hidden",
                    bgcolor: m3("secondary"),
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
                    <Typography variant="bodySmall" sx={{ color: m3("onSecondary") }}>
                      {te("noImage")}
                    </Typography>
                  )}
                </Box>
                <Stack spacing={1.5} sx={{ flex: 1, width: "100%" }}>
                  <Box>
                    <FormLabel
                      htmlFor={`${id}-illustration`}
                      sx={{ display: "block", mb: 0.5, color: "text.primary" }}
                    >
                      {t("heroImage")}
                    </FormLabel>
                    <Box
                      component="input"
                      id={`${id}-illustration`}
                      type="file"
                      accept={ACCEPTED_IMAGE_TYPES.join(",")}
                      disabled={!imagesEnabled || disabled}
                      onChange={async (e: React.ChangeEvent<HTMLInputElement>) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const result = await onUploadImage(file);
                        if ("error" in result) setImageError(result.error);
                        else {
                          setImageError(null);
                          setHero({ imageUrl: result.url });
                        }
                      }}
                      sx={{ font: "inherit", maxWidth: "100%" }}
                    />
                    {!imagesEnabled && (
                      <Typography
                        variant="bodySmall"
                        color="text.secondary"
                        sx={{ display: "block" }}
                      >
                        {te("imagesUnavailable")}
                      </Typography>
                    )}
                  </Box>
                  {hero.imageUrl && (
                    <>
                      <TextField
                        label={t("heroImageAlt")}
                        value={hero.imageAlt}
                        onChange={(e) => setHero({ imageAlt: e.target.value })}
                        error={Boolean(problemOf("heroImageAlt"))}
                        helperText={helper("heroImageAlt", t("heroImageAltHelp"))}
                        size="small"
                        slotProps={{ htmlInput: { maxLength: HOME_SECTION_LIMITS.imageAlt } }}
                      />
                      <Box>
                        <Button color="error" onClick={() => setHero({ imageUrl: null })}>
                          {te("removeImage")}
                        </Button>
                      </Box>
                    </>
                  )}
                </Stack>
              </Stack>
            </Box>
          </Stack>
        </SectionCard>

        {(["featuredPost", "nextDistribution", "producers"] as const).map((key) => (
          <SectionCard
            key={key}
            title={t(key)}
            visible={value[key].visible}
            onVisibleChange={(v) => setVisible(key, v)}
            disabled={disabled}
          >
            <Typography variant="bodyMedium" color="text.secondary">
              {t(`${key}Help`)}
            </Typography>
          </SectionCard>
        ))}
      </Stack>
    </Box>
  );
}

/** Une section : son titre, l'interrupteur « Afficher », puis ses champs ou sa description. */
function SectionCard({
  title,
  visible,
  onVisibleChange,
  disabled,
  children,
}: {
  title: string;
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
  disabled: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("Admin.pages.editor.sections");
  const id = useId();
  return (
    <Paper variant="outlined" component="section" aria-labelledby={id} sx={{ p: 2 }}>
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}
      >
        <Typography id={id} variant="titleSmall" component="h3">
          {title}
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={visible}
              disabled={disabled}
              onChange={(e) => onVisibleChange(e.target.checked)}
              // « Afficher » seul ne dit pas quoi : le nom de la section complète l'étiquette.
              slotProps={{ input: { "aria-label": t("showSection", { section: title }) } }}
            />
          }
          label={t("show")}
        />
      </Stack>
      {children}
    </Paper>
  );
}
