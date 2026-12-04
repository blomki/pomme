"use client";

import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import Close from "@mui/icons-material/Close";
import Facebook from "@mui/icons-material/Facebook";
import Instagram from "@mui/icons-material/Instagram";
import MenuIcon from "@mui/icons-material/Menu";
import YouTube from "@mui/icons-material/YouTube";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import MuiLink from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import type { SocialNetwork } from "@/domain/social-links";
import type { PublicViewer } from "@/server/public-viewer";

import { m3, SHAPE } from "../theme/create-theme";

const SOCIAL_ICONS: Record<SocialNetwork, typeof Facebook> = {
  facebook: Facebook,
  instagram: Instagram,
  youtube: YouTube,
};

/**
 * Gabarit du site public d'une AMAP (story H2, fiche #175, ADR 0055).
 * - En-tête : logo en grand (lien vers l'accueil), menu du site sur la même ligne, page courante
 *   soulignée, bouton « Connexion ». Sur téléphone, le menu se replie derrière un bouton « Menu »
 *   (un seul menu dans la page : pas de doublon pour les lecteurs d'écran).
 *   Connecté (fiche #185) : le bouton porte son prénom et l'initiale de son nom, et mène à son
 *   espace. L'en-tête est blanc (le blanc du thème, qui reste sombre en mode sombre) : il se
 *   détache du fond de papier de la page.
 * - Pied de page : icônes des réseaux sociaux de l'AMAP, puis les liens du site.
 * Le contenu de l'accueil est plus large que celui des autres pages, faites pour être lues.
 */
export function PublicSiteShell({
  amap,
  menu,
  legalPath,
  socialLinks,
  viewer = null,
  children,
}: {
  amap: { slug: string; name: string; logoUrl: string | null };
  menu: Array<{ title: string; path: string }>;
  legalPath: string | null;
  socialLinks: Array<{ network: SocialNetwork; url: string }>;
  /** La personne connectée, ou null. */
  viewer?: PublicViewer | null;
  children: ReactNode;
}) {
  const t = useTranslations("PublicSite");
  const pathname = usePathname();
  const base = `/${amap.slug}`;
  const isHome = pathname === base;
  // Menu replié (téléphone) : ouvert pour la page où on l'a ouvert. Une page ouverte depuis le
  // menu le referme donc d'elle-même.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const menuOpen = openOn === pathname;

  const isCurrent = (path: string) => {
    const href = `${base}${path}`;
    return pathname === href || (path !== "" && pathname.startsWith(`${href}/`));
  };

  return (
    <Box
      sx={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        // Les décors de l'accueil débordent un peu de leur section (fiche #182) : jamais de
        // défilement horizontal pour autant. « clip » ne crée pas de zone de défilement.
        overflowX: "clip",
      }}
    >
      <Box
        component="header"
        sx={{
          bgcolor: m3("surfaceContainerLowest"),
          color: m3("onSurface"),
          borderBottom: 1,
          borderColor: m3("outlineVariant"),
        }}
      >
        <Box
          sx={{
            maxWidth: 1240,
            mx: "auto",
            px: 2,
            py: 1.5,
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            columnGap: 3,
            rowGap: 1,
          }}
        >
          <Box
            component={Link}
            href={base}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              minWidth: 0,
              flex: { xs: 1, md: "0 1 auto" },
              color: "inherit",
              textDecoration: "none",
              borderRadius: SHAPE.medium,
            }}
          >
            {amap.logoUrl ? (
              // Le logo porte le nom de l'AMAP : son texte alternatif est le nom du lien.
              <Box
                component="img"
                src={amap.logoUrl}
                alt={amap.name}
                sx={{
                  height: { xs: 48, md: 72 },
                  width: "auto",
                  maxWidth: { xs: 200, md: 280 },
                  objectFit: "contain",
                  display: "block",
                }}
              />
            ) : (
              <Typography component="p" variant="headlineSmall" noWrap>
                {amap.name}
              </Typography>
            )}
          </Box>

          {menu.length > 0 && (
            <IconButton
              aria-expanded={menuOpen}
              aria-controls="menu-du-site"
              aria-label={t("menuButton")}
              onClick={() => setOpenOn(menuOpen ? null : pathname)}
              sx={{ display: { md: "none" } }}
            >
              {menuOpen ? <Close /> : <MenuIcon />}
            </IconButton>
          )}

          {menu.length > 0 && (
            <Box
              component="nav"
              id="menu-du-site"
              aria-label={t("menu")}
              sx={{
                // Téléphone : sous l'en-tête, ouvert par le bouton. Ordinateur : sur la ligne.
                display: { xs: menuOpen ? "block" : "none", md: "block" },
                order: { xs: 3, md: 0 },
                flexBasis: { xs: "100%", md: "auto" },
                flex: { md: 1 },
              }}
            >
              <Stack
                component="ul"
                direction={{ xs: "column", md: "row" }}
                sx={{
                  m: 0,
                  p: 0,
                  listStyle: "none",
                  gap: { xs: 0, md: 0.5 },
                  flexWrap: "wrap",
                  justifyContent: { md: "flex-end" },
                }}
              >
                {menu.map((item) => {
                  const href = `${base}${item.path}`;
                  const current = isCurrent(item.path);
                  return (
                    <li key={item.path}>
                      <MuiLink
                        component={Link}
                        href={href}
                        aria-current={pathname === href ? "page" : undefined}
                        underline="none"
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          minHeight: 44,
                          px: 1.25,
                          color: current ? m3("primary") : "inherit",
                          fontWeight: current ? 700 : 500,
                          // Page courante soulignée, comme sur la maquette ; au survol aussi.
                          textDecoration: current ? "underline" : "none",
                          textDecorationThickness: 2,
                          textUnderlineOffset: 6,
                          "&:hover": { textDecoration: "underline" },
                        }}
                      >
                        {item.title}
                      </MuiLink>
                    </li>
                  );
                })}
              </Stack>
            </Box>
          )}

          {viewer ? (
            // Nom accessible complet (« Camille D., mon espace (Camille Durand) ») : il commence
            // par le texte visible du bouton, pour la commande vocale (WCAG 2.5.3).
            <Button
              component={Link}
              nativeButton={false}
              href={viewer.href}
              variant="contained"
              startIcon={<AccountCircleOutlined />}
              aria-label={t("mySpace", { short: viewer.shortName, name: viewer.fullName })}
              sx={{ ml: { md: menu.length > 0 ? 0 : "auto" }, maxWidth: 220 }}
            >
              <Box
                component="span"
                sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              >
                {viewer.shortName}
              </Box>
            </Button>
          ) : (
            <Button
              component={Link}
              nativeButton={false}
              href="/connexion"
              variant="contained"
              sx={{ ml: { md: menu.length > 0 ? 0 : "auto" } }}
            >
              {t("signIn")}
            </Button>
          )}
        </Box>
      </Box>

      <Box
        component="main"
        id="contenu"
        tabIndex={-1}
        sx={{
          flex: 1,
          width: "100%",
          // L'accueil (sections côte à côte, quatre cartes de producteurs) prend plus de place
          // qu'une page de texte, qui reste à une largeur confortable à lire.
          maxWidth: isHome ? 1240 : 760,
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
        sx={{
          mt: 4,
          px: 2,
          py: 4,
          // Brun de la maquette : la couleur primaire de l'AMAP, assombrie (éclaircie en sombre).
          bgcolor: `color-mix(in srgb, ${m3("primary")} 70%, ${m3("onSurface")})`,
          color: m3("onPrimary"),
        }}
      >
        <Stack spacing={2.5} sx={{ maxWidth: 1240, mx: "auto", alignItems: "center" }}>
          {socialLinks.length > 0 && (
            <Stack component="ul" direction="row" sx={{ m: 0, p: 0, listStyle: "none", gap: 2 }}>
              {socialLinks.map(({ network, url }) => {
                const Icon = SOCIAL_ICONS[network];
                return (
                  <li key={network}>
                    <IconButton
                      component="a"
                      href={url}
                      rel="noopener noreferrer"
                      aria-label={t(`social.${network}`, { amap: amap.name })}
                      sx={{
                        bgcolor: m3("onPrimary"),
                        color: m3("primary"),
                        "&:hover": { bgcolor: m3("primaryContainer") },
                      }}
                    >
                      <Icon />
                    </IconButton>
                  </li>
                );
              })}
            </Stack>
          )}
          <Box component="nav" aria-label={t("footerMenu")}>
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
              {[
                { href: base, label: t("homeLink") },
                ...menu
                  // L'accueil et les mentions légales ont déjà leur lien : pas de doublon si
                  // l'admin les a aussi mis dans le menu.
                  .filter((item) => item.path !== "" && item.path !== legalPath)
                  .map((item) => ({ href: `${base}${item.path}`, label: item.title })),
                { href: `${base}/adherer`, label: t("join") },
                ...(legalPath ? [{ href: `${base}${legalPath}`, label: t("legal") }] : []),
                { href: viewer?.href ?? "/connexion", label: t("members") },
              ].map((link) => (
                <li key={link.href}>
                  <MuiLink
                    component={Link}
                    href={link.href}
                    underline="hover"
                    sx={{
                      color: "inherit",
                      display: "inline-flex",
                      minHeight: 32,
                      alignItems: "center",
                    }}
                  >
                    {link.label}
                  </MuiLink>
                </li>
              ))}
            </Stack>
          </Box>
          <Typography variant="bodySmall" component="p">
            {amap.name}
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
}
