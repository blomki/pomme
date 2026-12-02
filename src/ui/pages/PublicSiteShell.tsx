"use client";

import Close from "@mui/icons-material/Close";
import Facebook from "@mui/icons-material/Facebook";
import Instagram from "@mui/icons-material/Instagram";
import MenuIcon from "@mui/icons-material/Menu";
import YouTube from "@mui/icons-material/YouTube";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import MuiLink from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState, type ReactNode } from "react";

import type { SocialNetwork } from "@/domain/social-links";

import { m3 } from "../theme/create-theme";

const SOCIAL_ICONS: Record<SocialNetwork, typeof Facebook> = {
  facebook: Facebook,
  instagram: Instagram,
  youtube: YouTube,
};

/** Contour de focus bien visible, sur fond clair comme sur fond de couleur (pied de page). */
const focusRing = {
  "&:focus-visible": { outline: "2px solid currentColor", outlineOffset: 2 },
} as const;

type MenuItem = { title: string; path: string };

/**
 * Gabarit du site public d'une AMAP (stories H2 et H6), commun à toutes ses pages.
 *
 * - En-tête : logo en grand (son texte alternatif est le nom de l'AMAP ; sans logo, le nom
 *   s'affiche), menu du site sur la même ligne, page courante soulignée (aria-current), bouton
 *   « Connexion » ou « Mon espace ». Sur téléphone, le menu passe dans un tiroir ouvert par le
 *   bouton « Menu ».
 * - Pied de page aux couleurs du thème : icônes des réseaux sociaux de l'AMAP, puis les liens
 *   (accueil, pages du menu, Nous rejoindre, mentions légales, espace des membres).
 */
export function PublicSiteShell({
  amap,
  menu,
  legalPath,
  socialLinks,
  signedIn,
  children,
}: {
  amap: { slug: string; name: string; logoUrl: string | null };
  menu: MenuItem[];
  legalPath: string | null;
  /** Réseaux sociaux déjà contrôlés (visibleSocialLinks), dans l'ordre d'affichage. */
  socialLinks: Array<{ network: SocialNetwork; url: string }>;
  /** Personne connectée : « Mon espace » à la place de « Connexion ». */
  signedIn: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("PublicSite");
  const pathname = usePathname();
  const base = `/${amap.slug}`;
  const drawerId = useId();
  const [drawerOpen, setDrawerOpen] = useState(false);

  /** Lien du menu : la page courante est soulignée ; ses sous-pages la gardent en valeur. */
  const linkState = (item: MenuItem) => {
    const href = `${base}${item.path}`;
    return {
      href,
      exact: pathname === href,
      within: pathname === href || (item.path !== "" && pathname.startsWith(`${href}/`)),
    };
  };

  const account = (
    <Button
      component={Link}
      nativeButton={false}
      href={signedIn ? "/compte" : "/connexion"}
      variant="contained"
      sx={{ flexShrink: 0 }}
    >
      {signedIn ? t("mySpace") : t("signIn")}
    </Button>
  );

  const menuList = (direction: "row" | "column") => (
    <Stack
      component="ul"
      direction={direction}
      sx={{ m: 0, p: 0, listStyle: "none", gap: direction === "row" ? 0.5 : 1, flexWrap: "wrap" }}
    >
      {menu.map((item) => {
        const { href, exact, within } = linkState(item);
        return (
          <li key={item.path}>
            <MuiLink
              component={Link}
              href={href}
              aria-current={exact ? "page" : undefined}
              underline="none"
              onClick={() => setDrawerOpen(false)}
              sx={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: 44,
                px: 1.5,
                color: within ? "primary.main" : "text.primary",
                typography: "titleMedium",
                // Page courante : soulignée, comme sur la maquette.
                textDecoration: within ? "underline" : "none",
                textDecorationThickness: 2,
                textUnderlineOffset: 8,
                "&:hover": { textDecoration: "underline" },
                ...focusRing,
              }}
            >
              {item.title}
            </MuiLink>
          </li>
        );
      })}
    </Stack>
  );

  // Liens du pied de page : l'accueil, puis les autres pages du menu, puis ceux de l'application.
  const footerLinks: Array<{ label: string; href: string }> = [
    { label: t("home"), href: base },
    ...menu.filter((m) => m.path !== "").map((m) => ({ label: m.title, href: `${base}${m.path}` })),
    // Une page du menu porte déjà ce nom (souvent une présentation de l'adhésion) : pas de doublon.
    ...(menu.some((m) => m.title.trim().toLowerCase() === t("joinUs").toLowerCase())
      ? []
      : [{ label: t("joinUs"), href: `${base}/adherer` }]),
    ...(legalPath ? [{ label: t("legal"), href: `${base}${legalPath}` }] : []),
    { label: t("members"), href: "/connexion" },
  ];

  return (
    <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <Box
        component="header"
        sx={{ bgcolor: m3("surface"), borderBottom: 1, borderColor: m3("outlineVariant") }}
      >
        <Box
          sx={{
            maxWidth: 1280,
            mx: "auto",
            px: 2,
            py: { xs: 1, md: 1.5 },
            display: "flex",
            alignItems: "center",
            gap: 2,
          }}
        >
          <Box
            component={Link}
            href={base}
            sx={{
              display: "flex",
              alignItems: "center",
              minWidth: 0,
              color: "inherit",
              textDecoration: "none",
              borderRadius: 1,
              ...focusRing,
            }}
          >
            {amap.logoUrl ? (
              <Box
                component="img"
                src={amap.logoUrl}
                alt={amap.name}
                sx={{
                  display: "block",
                  height: { xs: 48, md: 72 },
                  maxWidth: { xs: 180, md: 260 },
                  objectFit: "contain",
                }}
              />
            ) : (
              <Typography
                component="p"
                variant="headlineSmall"
                // Sur téléphone, un nom long passe sur deux lignes plutôt que d'être coupé.
                sx={{
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {amap.name}
              </Typography>
            )}
          </Box>

          {menu.length > 0 && (
            <Box
              component="nav"
              aria-label={t("menu")}
              sx={{ display: { xs: "none", md: "block" }, ml: "auto" }}
            >
              {menuList("row")}
            </Box>
          )}
          <Box sx={{ display: { xs: "none", md: "block" }, ml: menu.length > 0 ? 1 : "auto" }}>
            {account}
          </Box>

          <Button
            onClick={() => setDrawerOpen(true)}
            startIcon={<MenuIcon />}
            aria-expanded={drawerOpen}
            aria-controls={drawerId}
            aria-haspopup="dialog"
            sx={{ display: { xs: "inline-flex", md: "none" }, ml: "auto", flexShrink: 0 }}
          >
            {t("menuButton")}
          </Button>
        </Box>
      </Box>

      <Drawer
        id={drawerId}
        anchor="right"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        slotProps={{ paper: { sx: { width: 300, maxWidth: "85vw", p: 2 } } }}
      >
        <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 1 }}>
          <IconButton onClick={() => setDrawerOpen(false)} aria-label={t("closeMenu")}>
            <Close />
          </IconButton>
        </Stack>
        {menu.length > 0 && (
          <Box component="nav" aria-label={t("menu")} sx={{ mb: 3 }}>
            {menuList("column")}
          </Box>
        )}
        <Box sx={{ px: 1.5 }}>{account}</Box>
      </Drawer>

      <Box
        component="main"
        id="contenu"
        tabIndex={-1}
        sx={{
          flex: 1,
          width: "100%",
          // L'accueil, en sections (story H5), prend plus de largeur que les pages de texte.
          maxWidth: pathname === base ? 1280 : 760,
          mx: "auto",
          px: 2,
          py: 4,
          outline: "none",
        }}
      >
        {children}
      </Box>

      <Box
        component="footer"
        sx={{ bgcolor: m3("primary"), color: m3("onPrimary"), px: 2, py: 4, mt: 4 }}
      >
        <Stack sx={{ maxWidth: 1280, mx: "auto", alignItems: "center", gap: 2.5 }}>
          {socialLinks.length > 0 && (
            <Stack component="ul" direction="row" sx={{ m: 0, p: 0, listStyle: "none", gap: 1.5 }}>
              {socialLinks.map(({ network, url }) => {
                const Icon = SOCIAL_ICONS[network];
                return (
                  <li key={network}>
                    <IconButton
                      component="a"
                      href={url}
                      rel="me noopener"
                      aria-label={t("socialLink", {
                        network: t(`networks.${network}`),
                        amap: amap.name,
                      })}
                      sx={{
                        bgcolor: m3("onPrimary"),
                        color: m3("primary"),
                        "&:hover": { bgcolor: m3("primaryContainer") },
                        "&:focus-visible": {
                          outline: "2px solid",
                          outlineColor: m3("onPrimary"),
                          outlineOffset: 2,
                        },
                      }}
                    >
                      <Icon />
                    </IconButton>
                  </li>
                );
              })}
            </Stack>
          )}
          <Box component="nav" aria-label={t("footerNav")}>
            <Stack
              component="ul"
              direction="row"
              sx={{
                m: 0,
                p: 0,
                listStyle: "none",
                columnGap: 3,
                rowGap: 1,
                flexWrap: "wrap",
                justifyContent: "center",
              }}
            >
              {footerLinks.map((link) => (
                <li key={link.href}>
                  <MuiLink
                    component={Link}
                    href={link.href}
                    underline="hover"
                    sx={{ color: "inherit", typography: "bodyLarge", ...focusRing }}
                  >
                    {link.label}
                  </MuiLink>
                </li>
              ))}
            </Stack>
          </Box>
          <Typography variant="bodyMedium">{amap.name}</Typography>
        </Stack>
      </Box>
    </Box>
  );
}
