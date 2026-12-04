"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useId, useState } from "react";

import {
  BANNER_GROUPS,
  readBannerVisual,
  type BannerGroup,
  type BannerImages,
} from "@/domain/banner-images";
import {
  removeBannerImageAction,
  saveBannerIconAction,
  saveBannerImageAction,
  searchBannerIconsAction,
} from "@/server/amap-settings-actions";
import type { IconSvg } from "@/server/icons";

import { useSnackbar } from "../feedback/SnackbarProvider";
import { ImageUpload } from "../forms/ImageUpload";
import { m3, SHAPE } from "../theme/create-theme";

import { IconGlyph, iconName, IconPickerDialog } from "./IconPickerDialog";

/**
 * « Visuels des bandeaux » des réglages (story S14, ADR 0049 ; fiche #198, ADR 0062) : pour chaque
 * famille d'écrans, une image déposée (personnage, illustration) ou une icône du jeu Material
 * Symbols, aux couleurs de l'AMAP. Un seul des deux : choisir l'un remplace l'autre. Sans
 * visuel, le bandeau montre le logo de l'AMAP. Visuels décoratifs : pas de texte alternatif.
 */
export function BannerImagesSection({
  amapSlug,
  images,
  icons,
  storageEnabled,
}: {
  amapSlug: string;
  images: BannerImages;
  /** Dessin des icônes choisies (aperçu). */
  icons: Partial<Record<BannerGroup, IconSvg>>;
  storageEnabled: boolean;
}) {
  const t = useTranslations("Admin.bannerImages");
  const showSnackbar = useSnackbar();
  const router = useRouter();
  const id = useId();
  const [picking, setPicking] = useState<BannerGroup | null>(null);
  const search = useCallback(
    async (query: string) => {
      const found = await searchBannerIconsAction(amapSlug, query);
      return Array.isArray(found) ? found : null;
    },
    [amapSlug],
  );

  return (
    <Paper variant="outlined" component="section" aria-labelledby={id} sx={{ p: 3 }}>
      <Typography id={id} variant="h2" sx={{ mb: 1 }}>
        {t("title")}
      </Typography>
      <Typography sx={{ mb: 3, color: "text.secondary" }}>{t("intro")}</Typography>
      <Stack spacing={4}>
        {BANNER_GROUPS.map((group) => {
          const visual = readBannerVisual(images[group]);
          const icon = visual?.kind === "icon" ? icons[group] : undefined;
          const label = t(`groups.${group}`);
          return (
            <Box key={group}>
              <ImageUpload
                heading="h3"
                title={label}
                current={visual?.kind === "image" ? { url: visual.url, alt: "" } : null}
                fallbackAlt={t("alt", { group: label })}
                enabled={storageEnabled}
                withAlt={false}
                fit="contain"
                onSave={(form) => saveBannerImageAction(amapSlug, group, form)}
                onRemove={() => removeBannerImageAction(amapSlug, group)}
                onSaved={(what) => {
                  showSnackbar({
                    message: t(what === "saved" ? "saved" : "removed", { group: label }),
                  });
                  router.refresh();
                }}
              />
              <Stack
                direction="row"
                spacing={2}
                sx={{ alignItems: "center", mt: 2, flexWrap: "wrap" }}
              >
                {icon && (
                  <Box
                    sx={{
                      p: 1,
                      borderRadius: SHAPE.medium,
                      border: 1,
                      borderColor: m3("outlineVariant"),
                      color: m3("primary"),
                    }}
                  >
                    <IconGlyph svg={icon} size={48} />
                  </Box>
                )}
                <Typography variant="bodyMedium" sx={{ color: "text.secondary" }}>
                  {icon ? t("iconChosen", { name: iconName(icon.id) }) : t("orIcon")}
                </Typography>
                <Button
                  variant="outlined"
                  onClick={() => setPicking(group)}
                  aria-label={t("chooseIconFor", { group: label })}
                >
                  {icon ? t("changeIcon") : t("chooseIcon")}
                </Button>
                {icon && (
                  <Button
                    onClick={() =>
                      void removeBannerImageAction(amapSlug, group).then((r) => {
                        if (r.status === "removed") {
                          showSnackbar({ message: t("iconRemoved", { group: label }) });
                          router.refresh();
                        }
                      })
                    }
                    aria-label={t("removeIconFor", { group: label })}
                  >
                    {t("removeIcon")}
                  </Button>
                )}
              </Stack>
            </Box>
          );
        })}
      </Stack>
      {picking && (
        <IconPickerDialog
          key={picking}
          title={t("pickerTitle", { group: t(`groups.${picking}`) })}
          current={icons[picking] ?? null}
          search={search}
          onClose={() => setPicking(null)}
          onSave={async (icon) => {
            const result = await saveBannerIconAction(amapSlug, picking, icon.id);
            if (result.status !== "saved") return false;
            showSnackbar({ message: t("iconSaved", { group: t(`groups.${picking}`) }) });
            setPicking(null);
            router.refresh();
            return true;
          }}
        />
      )}
    </Paper>
  );
}
