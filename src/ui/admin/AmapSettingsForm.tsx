"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import {
  removeAmapLogoAction,
  removeDefaultProducerPhotoAction,
  saveAmapLogoAction,
  saveAmapSettingsAction,
  saveDefaultProducerPhotoAction,
} from "@/server/amap-settings-actions";
import { DEFAULT_PRODUCER_ILLUSTRATION } from "@/domain/producer-illustration";
import { SOCIAL_NETWORKS } from "@/domain/social-links";
import type { AmapSettingsView, SaveSettingsProblem } from "@/server/amap-settings";

import { useSnackbar } from "../feedback/SnackbarProvider";
import { SaveButton } from "../forms/SaveButton";
import { useUnsavedChanges } from "../forms/useUnsavedChanges";
import { ImageUpload } from "../forms/ImageUpload";
import { ThemePreview } from "../platform/ThemePreview";
import { HEADING_FONTS, type HeadingFont } from "../theme/key-colors";

import { BannerImagesSection } from "./BannerImagesSection";
import { SHAPE } from "../theme/create-theme";

const COLORS = ["primary", "secondary", "tertiary"] as const;

/**
 * « Réglages de l'AMAP » (story A4) : nom affiché (l'adresse ne change pas ici), logo, couleurs
 * clés et police des titres avec aperçu clair et sombre, email de contact. Les paramètres se
 * règlent sur la page de leur thème (ADR 0051), le lieu et les horaires depuis le planning.
 */
export function AmapSettingsForm({
  amapSlug,
  settings,
  storageEnabled,
}: {
  amapSlug: string;
  settings: AmapSettingsView;
  storageEnabled: boolean;
}) {
  const t = useTranslations("Admin.settings");
  const tp = useTranslations("Platform");
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const [values, setValues] = useState({
    name: settings.name,
    ...settings.colors,
    headingFont: settings.headingFont as HeadingFont,
    contactEmail: settings.contactEmail,
    facebook: settings.socialLinks.facebook ?? "",
    instagram: settings.socialLinks.instagram ?? "",
    youtube: settings.socialLinks.youtube ?? "",
  } as Record<string, string>);
  const [problems, setProblems] = useState<SaveSettingsProblem[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const { dirty, markSaved } = useUnsavedChanges(values);

  const problemOf = (field: string) => problems.find((p) => p.field === field);
  const field = (name: string) => ({
    id: `reglage-${name}`,
    name,
    value: values[name] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
    error: Boolean(problemOf(name)),
    fullWidth: true,
  });

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dirty || pending) return;
    setPending(true);
    const sent = values;
    const result = await saveAmapSettingsAction(amapSlug, sent);
    setPending(false);
    if (result.status === "saved") {
      markSaved(sent);
      setProblems([]);
      setSummary(null);
      showSnackbar({ message: t("saved") });
      router.refresh();
      return;
    }
    setProblems(result.status === "invalid" ? result.problems : []);
    setSummary(result.status === "forbidden" ? t("forbidden") : t("fixErrors"));
    requestAnimationFrame(() => summaryRef.current?.focus());
  };

  const card = (id: string, title: string, children: React.ReactNode) => (
    <Paper variant="outlined" component="section" aria-labelledby={id} sx={{ p: 3 }}>
      <Typography id={id} variant="h2" sx={{ mb: 2 }}>
        {title}
      </Typography>
      <Stack spacing={2.5}>{children}</Stack>
    </Paper>
  );

  return (
    <Stack spacing={3} sx={{ maxWidth: 820 }}>
      <Paper variant="outlined" sx={{ p: 3 }}>
        <ImageUpload
          title={t("logo")}
          current={settings.logoUrl ? { url: settings.logoUrl, alt: settings.name } : null}
          fallbackAlt={t("logoAlt", { name: settings.name })}
          enabled={storageEnabled}
          withAlt={false}
          fit="contain"
          onSave={(form) => saveAmapLogoAction(amapSlug, form)}
          onRemove={() => removeAmapLogoAction(amapSlug)}
          onSaved={(what) => {
            showSnackbar({ message: t(what === "saved" ? "logoSaved" : "logoRemoved") });
            router.refresh();
          }}
        />
      </Paper>

      <BannerImagesSection
        amapSlug={amapSlug}
        images={settings.bannerImages}
        icons={settings.bannerIcons}
        storageEnabled={storageEnabled}
      />

      {/* Visuel des producteurs sans photo, sur l'accueil du site public (fiche #182). */}
      <Paper variant="outlined" sx={{ p: 3 }}>
        <ImageUpload
          title={t("defaultProducerPhoto.title")}
          current={
            settings.defaultProducerPhotoUrl
              ? { url: settings.defaultProducerPhotoUrl, alt: "" }
              : null
          }
          fallbackAlt={t("defaultProducerPhoto.alt")}
          enabled={storageEnabled}
          withAlt={false}
          fit="contain"
          onSave={(form) => saveDefaultProducerPhotoAction(amapSlug, form)}
          onRemove={() => removeDefaultProducerPhotoAction(amapSlug)}
          onSaved={(what) => {
            showSnackbar({
              message: t(
                what === "saved" ? "defaultProducerPhoto.saved" : "defaultProducerPhoto.removed",
              ),
            });
            router.refresh();
          }}
        />
        <Stack direction="row" spacing={2} sx={{ mt: 2, alignItems: "center" }}>
          {!settings.defaultProducerPhotoUrl && (
            <Box
              component="img"
              src={DEFAULT_PRODUCER_ILLUSTRATION}
              alt={t("defaultProducerPhoto.builtInAlt")}
              sx={{ width: 96, height: 96, objectFit: "contain", flexShrink: 0 }}
            />
          )}
          <Typography variant="bodyMedium" color="text.secondary">
            {settings.defaultProducerPhotoUrl
              ? t("defaultProducerPhoto.help")
              : `${t("defaultProducerPhoto.builtIn")} ${t("defaultProducerPhoto.help")}`}
          </Typography>
        </Stack>
      </Paper>

      <Box component="form" onSubmit={(e) => void submit(e)} noValidate>
        <Stack spacing={3}>
          {summary && (
            <Alert severity="error" ref={summaryRef} tabIndex={-1}>
              {summary}
            </Alert>
          )}

          {card(
            "identite",
            t("identity"),
            <>
              <TextField
                {...field("name")}
                label={t("name")}
                required
                helperText={problemOf("name") && tp(`problems.${problemOf("name")!.problem}`)}
              />
              <TextField
                id="reglage-adresse"
                label={t("slug")}
                value={`/${settings.slug}`}
                slotProps={{ htmlInput: { readOnly: true } }}
                helperText={t("slugHelp")}
              />
              <TextField
                {...field("contactEmail")}
                type="email"
                label={t("contactEmail")}
                helperText={problemOf("contactEmail") ? t("emailInvalid") : t("contactEmailHelp")}
              />
            </>,
          )}

          {card(
            "theme",
            t("theme"),
            <>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                {COLORS.map((color) => (
                  <Stack key={color} direction="row" spacing={1} sx={{ flex: 1 }}>
                    <TextField
                      {...field(color)}
                      label={tp(`fields.${color}`)}
                      required
                      helperText={problemOf(color) ? tp("problems.color") : tp("fields.colorHelp")}
                    />
                    <Box
                      component="input"
                      type="color"
                      aria-label={tp("pickColor", {
                        label: tp(`fields.${color}`).toLowerCase(),
                      })}
                      value={/^#[0-9a-fA-F]{6}$/.test(values[color]!) ? values[color] : "#000000"}
                      onChange={field(color).onChange}
                      sx={{
                        width: 48,
                        height: 56,
                        p: 0.5,
                        border: 1,
                        borderColor: "divider",
                        borderRadius: SHAPE.medium,
                        bgcolor: "transparent",
                        cursor: "pointer",
                      }}
                    />
                  </Stack>
                ))}
              </Stack>
              <TextField {...field("headingFont")} select label={tp("fields.headingFont")}>
                {HEADING_FONTS.map((font) => (
                  <MenuItem key={font} value={font}>
                    {font}
                  </MenuItem>
                ))}
              </TextField>
              <Box component="section" aria-labelledby="apercu">
                <Typography id="apercu" variant="titleMedium" component="h3" sx={{ mb: 1 }}>
                  {tp("preview")}
                </Typography>
                <ThemePreview
                  colors={{
                    primary: values.primary!,
                    secondary: values.secondary!,
                    tertiary: values.tertiary!,
                  }}
                  headingFont={values.headingFont as HeadingFont}
                />
              </Box>
            </>,
          )}

          {card(
            "reseaux",
            t("social.title"),
            <>
              <Typography variant="bodyMedium" color="text.secondary">
                {t("social.intro")}
              </Typography>
              {SOCIAL_NETWORKS.map((network) => (
                <TextField
                  key={network}
                  {...field(network)}
                  type="url"
                  label={t(`social.${network}`)}
                  placeholder={t(`social.${network}Example`)}
                  helperText={problemOf(network) ? t("social.invalid") : undefined}
                />
              ))}
            </>,
          )}

          <Box>
            <SaveButton type="submit" variant="contained" dirty={dirty} pending={pending}>
              {t("save")}
            </SaveButton>
          </Box>
        </Stack>
      </Box>
    </Stack>
  );
}
