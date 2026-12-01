"use client";

import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import ReceiptLongOutlined from "@mui/icons-material/ReceiptLongOutlined";
import ShoppingBasketOutlined from "@mui/icons-material/ShoppingBasketOutlined";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import Paper from "@mui/material/Paper";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { m3 } from "../theme/create-theme";

import { activeHref } from "./active-href";
import { SHELL_MAX_WIDTH } from "./MobileShell";

/**
 * Barre du bas de l'espace famille (écran 1) : Accueil, Commande, Chèques, Profil. « Commande »
 * reste active sur les pages d'un producteur et sur le récapitulatif ; sans commande ouverte, la
 * page dit pourquoi (clôturée, pas encore ouverte). Fiche #145.
 */
export function FamilyBottomNavigation({ amapSlug }: { amapSlug: string }) {
  const t = useTranslations("Nav.family");
  const pathname = usePathname();
  const items = [
    { href: `/${amapSlug}/famille`, key: "home", icon: <HomeOutlined /> },
    { href: `/${amapSlug}/famille/commande`, key: "order", icon: <ShoppingBasketOutlined /> },
    { href: `/${amapSlug}/famille/cheques`, key: "cheques", icon: <ReceiptLongOutlined /> },
    { href: "/compte", key: "profile", icon: <AccountCircleOutlined /> },
  ] as const;
  const active = activeHref(
    pathname,
    items.map((item) => item.href),
  );
  return (
    <Paper
      component="nav"
      aria-label={t("label")}
      square
      // Même fond que la barre (thème) sur toute la largeur : sur un grand écran, les entrées
      // restent centrées sans dessiner un rectangle au milieu (fiche #141).
      sx={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: "appBar",
        bgcolor: m3("surfaceContainer"),
      }}
    >
      {/* Entrées alignées sur la colonne du gabarit (fiche #141) ; le fond reste pleine largeur. */}
      <BottomNavigation showLabels value={active} sx={{ maxWidth: SHELL_MAX_WIDTH, mx: "auto" }}>
        {items.map((item) => (
          <BottomNavigationAction
            key={item.href}
            value={item.href}
            label={t(item.key)}
            icon={item.icon}
            component={Link}
            href={item.href}
            nativeButton={false}
            aria-current={active === item.href ? "page" : undefined}
          />
        ))}
      </BottomNavigation>
    </Paper>
  );
}
