"use client";

import LeafOutlined from "@mui/icons-material/EnergySavingsLeafOutlined";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";

import { bannerVisualFor, type BannerGroup } from "@/domain/banner-images";
import type { IconSvg } from "@/server/icons";

import { m3, SHAPE } from "../theme/create-theme";

/** Visuel d'une famille, prêt à afficher : image déposée, ou icône déjà dessinée (fiche #198). */
export type ShownBannerVisual = { kind: "image"; url: string } | { kind: "icon"; svg: IconSvg };

/** Visuels des bandeaux d'un espace : par famille d'écrans (story S14), et le logo par défaut. */
export type BannerSource = {
  visuals: Partial<Record<BannerGroup, ShownBannerVisual>>;
  logoUrl: string | null;
};

export const NO_BANNER: BannerSource = { visuals: {}, logoUrl: null };

/**
 * Images des bandeaux, posées une fois par le gabarit (`DesktopShell`) : les pages n'ont pas à
 * les transmettre. Le bandeau choisit celle de la famille de l'écran ouvert, sinon le logo.
 */
export const BannerImageContext = createContext<BannerSource>(NO_BANNER);

/**
 * Bandeau d'en-tête de page (charte du 2026-11-26, stories H1 et S14) : titre h1 dans la police
 * des titres de l'AMAP, phrase d'explication, image de l'AMAP à droite (décorative). Fond en
 * dégradé de la couleur secondaire du thème, pour que chaque AMAP garde ses couleurs ; le texte
 * en `onSecondary` garde un contraste d'au moins 4,5:1, en clair comme en sombre (tons M3).
 */
export function PageBanner({
  title,
  children,
  imageUrl,
}: {
  title: string;
  /** Phrase d'explication sous le titre. */
  children?: ReactNode;
  /** Image propre à cet écran ; sinon celle de sa famille d'écrans, ou le logo de l'AMAP. */
  imageUrl?: string | null;
}) {
  const source = useContext(BannerImageContext);
  const pathname = usePathname();
  const logo: ShownBannerVisual | null = source.logoUrl
    ? { kind: "image", url: source.logoUrl }
    : null;
  const visual: ShownBannerVisual | null =
    imageUrl === undefined
      ? bannerVisualFor(pathname, source.visuals, logo)
      : imageUrl
        ? { kind: "image", url: imageUrl }
        : null;
  // Cadre du visuel, image ou icône : carré clair, coins arrondis, à droite du texte.
  const frame = {
    position: "relative",
    alignSelf: { xs: "flex-end", sm: "center" },
    width: { xs: 72, sm: 96 },
    height: { xs: 72, sm: 96 },
    flexShrink: 0,
    borderRadius: SHAPE.medium,
    bgcolor: m3("surface"),
    p: 1,
  } as const;
  return (
    <Box
      sx={{
        position: "relative",
        overflow: "hidden",
        borderRadius: SHAPE.medium,
        px: { xs: 3, md: 4.5 },
        py: 3,
        mb: 3,
        display: "flex",
        // Téléphone : image sous le texte, alignée en bas à droite ; ordinateur : à droite,
        // centrée verticalement.
        flexDirection: { xs: "column", sm: "row" },
        alignItems: { xs: "stretch", sm: "center" },
        gap: { xs: 2, sm: 3 },
        color: m3("onSecondary"),
        background: `linear-gradient(120deg, ${m3("secondary")} 0%, color-mix(in srgb, ${m3("secondary")} 88%, ${m3("onSecondary")}) 100%)`,
      }}
    >
      {/* Motif de feuille décoratif, discret, en bas à gauche. */}
      <LeafOutlined
        aria-hidden
        sx={{
          position: "absolute",
          left: -12,
          bottom: -18,
          fontSize: 96,
          opacity: 0.12,
          transform: "rotate(-20deg)",
          pointerEvents: "none",
        }}
      />
      <Box sx={{ position: "relative", flex: 1, minWidth: 0 }}>
        <Typography
          variant="h1"
          sx={{ fontSize: { xs: "1.875rem", md: "2.25rem" }, lineHeight: 1.2, mb: 1 }}
        >
          {title}
        </Typography>
        {children && (
          <Typography variant="bodyMedium" component="p" sx={{ maxWidth: 640 }}>
            {children}
          </Typography>
        )}
      </Box>
      {visual?.kind === "image" && (
        <Box
          component="img"
          src={visual.url}
          alt=""
          aria-hidden
          sx={{ ...frame, objectFit: "contain" }}
        />
      )}
      {visual?.kind === "icon" && (
        // Icône décorative (fiche #198) : dessin du jeu Material Symbols, en `currentColor`, donc
        // dans la couleur primaire du thème de l'AMAP, en clair comme en sombre. Son contenu vient
        // du paquet d'icônes, jamais d'une saisie.
        <Box
          component="svg"
          viewBox={visual.svg.viewBox}
          aria-hidden
          focusable="false"
          data-banner-icon={visual.svg.id}
          sx={{ ...frame, color: m3("primary") }}
          dangerouslySetInnerHTML={{ __html: visual.svg.body }}
        />
      )}
    </Box>
  );
}
