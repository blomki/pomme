"use client";

import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

import { AccountLink } from "../navigation/AccountLink";

/** Largeur de la colonne du gabarit mobile, sur un grand écran. */
export const SHELL_MAX_WIDTH = 640;

/**
 * Gabarit mobile (familles, producteurs, pages publiques) : barre du haut avec le nom de
 * l'AMAP dans sa police de titre, contenu sur une colonne, barre de navigation du bas facultative.
 * Sur un grand écran, le fond des barres occupe toute la largeur, mais leur contenu reste aligné
 * sur la colonne centrale (SHELL_MAX_WIDTH), comme le contenu de la page (fiche #141).
 */
export function MobileShell({
  title,
  modeMenu,
  bottomNavigation,
  children,
}: {
  title: string;
  /** Bouton « Mode » (fiche #126) : pas de menu « burger » ici, il reste dans l'en-tête. */
  modeMenu?: ReactNode;
  bottomNavigation?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <AppBar position="sticky" component="header">
        <Toolbar
          sx={{ gap: 1, minHeight: 64, width: "100%", maxWidth: SHELL_MAX_WIDTH, mx: "auto" }}
        >
          <Typography component="p" variant="headlineSmall" noWrap sx={{ flex: 1, minWidth: 0 }}>
            {title}
          </Typography>
          {modeMenu}
          <AccountLink />
        </Toolbar>
      </AppBar>
      <Box
        component="main"
        id="contenu"
        tabIndex={-1}
        sx={{
          flex: 1,
          width: "100%",
          maxWidth: SHELL_MAX_WIDTH,
          mx: "auto",
          px: 2,
          pt: 3,
          // Laisse la place à la barre du bas, fixée en bas de l'écran.
          pb: bottomNavigation ? 13 : 3,
          outline: "none",
        }}
      >
        {children}
      </Box>
      {bottomNavigation}
    </Box>
  );
}
