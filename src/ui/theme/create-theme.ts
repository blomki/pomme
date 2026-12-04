import { createTheme, type Theme } from "@mui/material/styles";

import { COLOR_SCHEME_ATTRIBUTE } from "./color-scheme";
import type { ThemeConfig } from "./key-colors";
import { createM3Schemes, successColors, type M3Role, type M3Scheme } from "./m3-colors";
import { createM3Typography } from "./typography";

/** Variable CSS d'un rôle M3 : suit automatiquement le mode clair ou sombre. */
export const m3 = (role: M3Role) => `var(--mui-palette-m3-${role})`;

/**
 * Couche d'état M3 : un voile de la couleur du contenu (currentColor) posé sur le fond,
 * à 8 % au survol, 10 % au focus et à l'appui. Le fond garde ainsi sa couleur.
 */
const stateLayer = (opacity: number) => {
  const veil = `color-mix(in srgb, currentColor ${opacity}%, transparent)`;
  return { backgroundImage: `linear-gradient(${veil}, ${veil})` };
};

/** Tuile de grain de papier, grise, raccordable (scripts/make-paper-tile.mjs, ADR 0057). */
export const PAPER_TILE = "/textures/papier.webp";

/**
 * Fond de page « papier » (fiche #185), posé une seule fois sur `body` : la couleur de surface
 * du thème de l'AMAP, et par-dessus la tuile de grain, mêlées en « hard-light » (lumière crue).
 * La tuile est centrée sur le gris moyen : là où elle vaut 50 %, la couleur reste exactement
 * celle du thème ; un peu plus sombre, elle l'assombrit d'autant ; un peu plus clair, elle
 * l'éclaircit. Le même grain se voit donc en clair (petites ombres) comme en sombre (petites
 * lumières), alors qu'un « multiply » ne ferait presque rien sur un fond sombre. Changer la
 * couleur du thème change la teinte du papier, sans autre image.
 * En-têtes, pieds de page et menus ont leur propre fond, uni, qui masque le papier.
 */
const paperBackground = {
  backgroundColor: m3("surface"),
  backgroundImage: `url(${PAPER_TILE})`,
  backgroundRepeat: "repeat",
  backgroundBlendMode: "hard-light",
  // Impression : papier blanc, sans grain.
  "@media print": { backgroundImage: "none" },
};

/** Rayons M3 (en px) : petit, moyen, grand, très grand, pilule. */
export const M3_SHAPE = {
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  extraLarge: 28,
  full: 9999,
};

/** Courbes et durées de mouvement M3. */
export const M3_EASING = {
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  emphasizedDecelerate: "cubic-bezier(0.05, 0.7, 0.1, 1)",
  emphasizedAccelerate: "cubic-bezier(0.3, 0, 0.8, 0.15)",
  standardAccelerate: "cubic-bezier(0.3, 0, 1, 1)",
};

function toPalette(s: M3Scheme, success?: { main: string; light: string; on: string }) {
  // MUI attend main / light / dark / contrastText. « dark » sert au survol des boutons pleins :
  // on garde la même couleur et on ajoute une couche d'état (voir MuiButton plus bas).
  const color = (main: string, container: string, on: string) => ({
    main,
    light: container,
    dark: main,
    contrastText: on,
  });
  return {
    primary: color(s.primary, s.primaryContainer, s.onPrimary),
    secondary: color(s.secondary, s.secondaryContainer, s.onSecondary),
    tertiary: color(s.tertiary, s.tertiaryContainer, s.onTertiary),
    error: color(s.error, s.errorContainer, s.onError),
    ...(success && { success: color(success.main, success.light, success.on) }),
    background: { default: s.surface, paper: s.surfaceContainerLow },
    text: { primary: s.onSurface, secondary: s.onSurfaceVariant },
    divider: s.outlineVariant,
    action: { hoverOpacity: 0.08, focusOpacity: 0.1, selectedOpacity: 0.1, activatedOpacity: 0.1 },
    m3: s,
  };
}

/**
 * Thème Material UI « façon M3 » d'une AMAP (ou de la plateforme).
 *
 * Les couleurs sont exposées en variables CSS (cssVariables) pour les deux modes ; l'attribut
 * COLOR_SCHEME_ATTRIBUTE posé sur <html> choisit le mode, sans recalcul ni rechargement.
 */
export function createAmapTheme(config: ThemeConfig): Theme {
  const schemes = createM3Schemes(config.keyColors);
  const light = { ...schemes.light, ...config.lightOverrides };
  const success = config.success ? successColors(config.success) : undefined;

  return createTheme({
    cssVariables: { colorSchemeSelector: COLOR_SCHEME_ATTRIBUTE },
    colorSchemes: {
      light: { palette: toPalette(light, success?.light) },
      dark: { palette: toPalette(schemes.dark, success?.dark) },
    },
    shape: { borderRadius: M3_SHAPE.medium },
    typography: createM3Typography(config.headingFont),
    // Animations coupées si l'utilisateur a demandé « réduire les animations ».
    motion: { reducedMotion: "system" },
    transitions: {
      easing: {
        easeInOut: M3_EASING.standard,
        easeOut: M3_EASING.emphasizedDecelerate,
        easeIn: M3_EASING.emphasizedAccelerate,
        sharp: M3_EASING.standardAccelerate,
      },
      duration: {
        shortest: 100,
        shorter: 200,
        short: 250,
        standard: 300,
        complex: 400,
        enteringScreen: 400,
        leavingScreen: 200,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: { body: paperBackground },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: M3_SHAPE.full,
            // Charte S14 : boutons pilule d'environ 40 px. La cible reste bien au-dessus des
            // 24 px minimum du critère WCAG 2.5.8.
            minHeight: 40,
            paddingInline: 24,
            "&:hover": stateLayer(8),
            "&.Mui-focusVisible": stateLayer(10),
            "&:active": stateLayer(10),
          },
        },
        variants: [
          {
            props: { variant: "tonal" },
            style: {
              backgroundColor: m3("secondaryContainer"),
              color: m3("onSecondaryContainer"),
              "&:hover": { backgroundColor: m3("secondaryContainer") },
            },
          },
          {
            props: { variant: "outlined" },
            style: { borderColor: m3("outline") },
          },
        ],
      },
      MuiIconButton: {
        styleOverrides: { root: { padding: 12 } }, // 24 px d'icône + 2 × 12 = 48 px
      },
      MuiFab: {
        styleOverrides: { root: { borderRadius: M3_SHAPE.large, boxShadow: "none" } },
      },
      MuiPaper: {
        // M3 marque l'élévation par la teinte de la surface, pas par une ombre ni un dégradé.
        styleOverrides: { root: { backgroundImage: "none" } },
        variants: [
          {
            // Cartes de formulaire et de tableau (charte S14) : fond de surface, bordure
            // discrète, coins de 16 px, sans ombre.
            props: { variant: "outlined" },
            style: {
              borderRadius: M3_SHAPE.large,
              borderColor: m3("outlineVariant"),
              backgroundColor: m3("surface"),
            },
          },
        ],
      },
      MuiTableHead: {
        styleOverrides: { root: { backgroundColor: m3("surfaceContainerLow") } },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderBottomColor: m3("outlineVariant") },
          head: { fontSize: "0.75rem", lineHeight: "1rem", fontWeight: 700, letterSpacing: 0.5 },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          // Survol léger des lignes de données (pas de l'en-tête).
          root: { ".MuiTableBody-root &:hover": { backgroundColor: m3("surfaceContainerLow") } },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { borderRadius: M3_SHAPE.large, backgroundColor: m3("surfaceContainerLow") },
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: "inherit" },
        styleOverrides: {
          // En-tête blanc (fiche #185) : « surfaceContainerLowest » est le blanc du thème en clair
          // et la surface la plus sombre en sombre. Uni, il se détache du papier de la page.
          root: { backgroundColor: m3("surfaceContainerLowest"), color: m3("onSurface") },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: { backgroundColor: m3("surfaceContainerLow"), borderRight: "none" },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: M3_SHAPE.full,
            minHeight: 56,
            "&.Mui-selected, &.Mui-selected:hover": {
              backgroundColor: m3("secondaryContainer"),
              color: m3("onSecondaryContainer"),
            },
          },
        },
      },
      // Interrupteur Material Design 3 (fiche #154) : rail de 52 × 32 px bordé, curseur de 16 px
      // éteint, 24 px allumé, sur la couleur primaire ; zone cliquable de 48 px de haut.
      MuiSwitch: {
        styleOverrides: {
          root: { width: 68, height: 48, padding: 8 },
          switchBase: {
            padding: 12,
            "&.Mui-checked": {
              transform: "translateX(20px)",
              "& + .MuiSwitch-track": {
                backgroundColor: m3("primary"),
                borderColor: m3("primary"),
                opacity: 1,
              },
              "& .MuiSwitch-thumb": { backgroundColor: m3("onPrimary"), transform: "scale(1)" },
            },
            "&.Mui-disabled + .MuiSwitch-track": { opacity: 0.38 },
            "&.Mui-disabled .MuiSwitch-thumb": { opacity: 0.6 },
          },
          thumb: {
            width: 24,
            height: 24,
            boxShadow: "none",
            backgroundColor: m3("outline"),
            transform: "scale(0.667)",
            transition: "transform 150ms, background-color 150ms",
          },
          track: {
            borderRadius: 16,
            opacity: 1,
            boxSizing: "border-box",
            border: "2px solid",
            borderColor: m3("outline"),
            backgroundColor: m3("surfaceContainerHighest"),
          },
        },
      },
      MuiBottomNavigation: {
        styleOverrides: { root: { height: 80, backgroundColor: m3("surfaceContainer") } },
      },
      MuiBottomNavigationAction: {
        styleOverrides: {
          root: {
            minWidth: 64,
            gap: 4,
            color: m3("onSurfaceVariant"),
            "& .MuiSvgIcon-root": { width: 64, height: 32, padding: "4px 20px", borderRadius: 16 },
            "&.Mui-selected": { color: m3("onSurface") },
            "&.Mui-selected .MuiSvgIcon-root": {
              backgroundColor: m3("secondaryContainer"),
              color: m3("onSecondaryContainer"),
            },
          },
          label: {
            fontSize: "0.75rem",
            fontWeight: 700,
            "&.Mui-selected": { fontSize: "0.75rem" },
          },
        },
      },
      MuiChip: {
        // Puces pilules (charte S14), statuts compris.
        styleOverrides: { root: { borderRadius: M3_SHAPE.full } },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { borderRadius: M3_SHAPE.extraSmall },
          notchedOutline: { borderColor: m3("outline") },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 24, // charte S14
            backgroundColor: m3("surfaceContainerHigh"),
            // Téléphone (sous 600 px) : presque plein écran, 16 px de marge (charte S14). MUI
            // laisse sinon 32 px de chaque côté, trop sur un écran de 360 px.
            "@media (max-width: 599.95px)": {
              margin: 16,
              width: "calc(100% - 32px)",
              maxWidth: "calc(100% - 32px)",
            },
          },
        },
      },
      MuiSnackbarContent: {
        styleOverrides: {
          root: {
            borderRadius: M3_SHAPE.large, // charte S14
            backgroundColor: m3("inverseSurface"),
            color: m3("inverseOnSurface"),
          },
          action: { color: m3("inversePrimary"), "& .MuiButton-root": { color: "inherit" } },
        },
      },
      // Infobulle « simple » de Material Design 3 : fond opaque inverseSurface. Le gris
      // semi-transparent de MUI laissait passer le fond, et le contraste du texte en dépendait
      // (signalé par axe sur l'infobulle « Mon compte »).
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: m3("inverseSurface"),
            color: m3("inverseOnSurface"),
            borderRadius: M3_SHAPE.extraSmall,
          },
        },
      },
      MuiSkeleton: {
        styleOverrides: { root: { backgroundColor: m3("surfaceContainerHighest") } },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            minHeight: 48,
            "&.Mui-selected": {
              backgroundColor: m3("secondaryContainer"),
              color: m3("onSecondaryContainer"),
            },
          },
        },
      },
    },
  });
}
