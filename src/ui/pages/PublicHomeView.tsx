"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { heroTexts, type HomeHero, type HomeSections } from "@/domain/home-sections";
import { formatDate } from "@/i18n/dates";
import type { PublicHome } from "@/server/pages";

import { m3, SHAPE } from "../theme/create-theme";
import { visuallyHidden } from "../visually-hidden";

import { DistributionSign } from "./DistributionSign";
import { FooterDecorations, HeroDecorations } from "./HomeDecorations";

const atNoon = (date: string) => `${date}T12:00:00Z`;

/**
 * Accueil du site public, en sections (fiche #174, ADR 0054) : bandeau, billet mis en avant et
 * prochaine distribution côte à côte, puis les producteurs. La mise en page est fixe ; l'admin
 * remplit le bandeau et choisit les sections affichées. Une section automatique sans contenu
 * (pas de billet, pas de producteur) ne s'affiche pas.
 */
export function PublicHomeView({
  amap,
  summary,
  sections,
  home,
  signedIn = false,
}: {
  amap: { slug: string; name: string };
  /** Résumé de la page d'accueil : sous-titre du bandeau s'il n'en a pas. */
  summary: string;
  sections: HomeSections;
  home: PublicHome;
  /** Connecté (fiche #185) : déjà membre, ou du moins déjà un compte ; pas de « Rejoindre ». */
  signedIn?: boolean;
}) {
  const base = `/${amap.slug}`;
  const showPost = sections.featuredPost.visible && home.latestPost !== null;
  const showDistribution = sections.nextDistribution.visible;
  const { title, subtitle } = heroTexts(sections.hero, { amapName: amap.name, summary });

  return (
    <Box
      sx={{ position: "relative", display: "flex", flexDirection: "column", gap: { xs: 4, md: 6 } }}
    >
      {sections.hero.visible ? (
        <Hero hero={sections.hero} title={title} subtitle={subtitle} />
      ) : (
        // Le titre de la page reste, pour les lecteurs d'écran et le plan de la page.
        <Typography variant="displaySmall" component="h1">
          {title}
        </Typography>
      )}

      {(showPost || showDistribution) && (
        <Box
          sx={{
            display: "grid",
            gap: { xs: 4, md: 5 },
            alignItems: "start",
            gridTemplateColumns: {
              xs: "1fr",
              md: showPost && showDistribution ? "minmax(0, 3fr) minmax(320px, 2fr)" : "1fr",
            },
          }}
        >
          {showPost && <FeaturedPost base={base} post={home.latestPost!} />}
          {showDistribution && (
            <NextDistribution base={base} next={home.nextDistribution} showJoin={!signedIn} />
          )}
        </Box>
      )}

      {sections.producers.visible && home.producers.length > 0 && (
        <Producers producers={home.producers} />
      )}

      <FooterDecorations />
    </Box>
  );
}

/**
 * La carotte du bandeau : l'illustration d'origine de la maquette (fiche #201), servie telle
 * quelle depuis public/illustrations/ (fichier relu et versionné : ni script ni lien). Elle est
 * déjà dessinée en biais, pointe en bas à gauche.
 *
 * Exception assumée à la règle « jamais de couleur en dur » (ADR 0056) : la carotte garde les
 * couleurs du dessin (orange, fanes vertes, trait brun), pour toutes les AMAP et en clair comme en
 * sombre. Une carotte a les couleurs d'une carotte : une AMAP au thème rose n'aurait pas de carotte
 * rose. En sombre, l'orange plein reste bien visible sur le fond du bandeau ; le halo clair du fond
 * (couleurs du thème) suffit, le tracé n'est pas retouché.
 */
const CARROT_SRC = "/illustrations/carrot.svg";

/**
 * Place de la carotte dans le bandeau, par taille d'écran : largeur et retrait depuis le bord
 * droit. Le halo clair du fond se calcule avec les mêmes valeurs (variables CSS), il suit donc la
 * carotte à toutes les largeurs. Sur téléphone, la carotte se couche dans le coin en bas à droite,
 * sous le texte.
 */
const CARROT = {
  width: { xs: "92px", sm: "160px", md: "240px" },
  right: { xs: "8px", sm: "24px", md: "56px" },
  /** Hauteur du centre de la carotte, depuis le haut du bandeau (pour le halo). */
  centerY: { xs: "calc(100% - 56px)", sm: "50%" },
};

/**
 * Bandeau d'accueil : titre, sous-titre, et à droite l'illustration de l'AMAP, ou la carotte si
 * l'AMAP n'en a pas choisi (fiches #182, #201). La carotte déborde du bandeau en haut et en bas ;
 * un halo clair, derrière elle, se fond dans la couleur du bandeau.
 */
function Hero({ hero, title, subtitle }: { hero: HomeHero; title: string; subtitle: string }) {
  const withCarrot = !hero.imageUrl;
  return (
    <Box
      sx={{
        position: "relative",
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: hero.imageUrl ? "minmax(0, 1fr) auto" : "1fr" },
        alignItems: "center",
        gap: { xs: 2, md: 4 },
        px: { xs: 3, md: 8 },
        py: { xs: 4, md: 6 },
        // La carotte a sa place réservée : le texte ne passe jamais dessous.
        pr: withCarrot ? { xs: 3, sm: "200px", md: "320px" } : undefined,
        pb: withCarrot ? { xs: "120px", sm: 4, md: 6 } : undefined,
        mt: withCarrot ? { xs: 0, sm: 2, md: 3 } : undefined,
        mb: withCarrot ? { xs: 2, sm: 2, md: 3 } : undefined,
        // Des coins à peine arrondis : un bandeau, pas une bulle (fiche #182).
        borderRadius: SHAPE.medium,
        color: m3("onSecondary"),
        "--carrot-w": CARROT.width,
        "--carrot-r": CARROT.right,
        "--carrot-y": CARROT.centerY,
        // Fond : la couleur secondaire, éclaircie vers la droite, avec un halo clair. Le halo est
        // centré sur la carotte (ou sur l'illustration de l'AMAP, à droite).
        backgroundColor: m3("secondary"),
        backgroundImage: withCarrot
          ? `radial-gradient(circle at calc(100% - var(--carrot-r) - var(--carrot-w) / 2) var(--carrot-y), color-mix(in srgb, ${m3("secondaryContainer")} 75%, transparent) 0%, color-mix(in srgb, ${m3("secondaryContainer")} 30%, transparent) 16%, transparent 32%), linear-gradient(90deg, ${m3("secondary")} 0%, color-mix(in srgb, ${m3("secondary")} 75%, ${m3("secondaryContainer")}) 100%)`
          : `radial-gradient(circle at 85% 50%, color-mix(in srgb, ${m3("secondaryContainer")} 55%, transparent) 0%, transparent 45%), linear-gradient(90deg, ${m3("secondary")} 0%, color-mix(in srgb, ${m3("secondary")} 75%, ${m3("secondaryContainer")}) 100%)`,
      }}
    >
      <HeroDecorations />
      <Box sx={{ minWidth: 0, position: "relative" }}>
        <Typography
          variant="displayMedium"
          component="h1"
          sx={{
            color: m3("tertiaryContainer"),
            fontSize: { xs: "2.25rem", md: "3.5rem" },
            lineHeight: 1.15,
            overflowWrap: "anywhere",
          }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography
            component="p"
            sx={{
              mt: 2,
              maxWidth: "40rem",
              fontSize: { xs: "1.0625rem", md: "1.375rem" },
              lineHeight: 1.45,
              whiteSpace: "pre-line",
            }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      {hero.imageUrl ? (
        <Box
          component="img"
          src={hero.imageUrl}
          // Sans description, l'illustration est décorative : ignorée par les lecteurs d'écran.
          alt={hero.imageAlt}
          sx={{
            justifySelf: { xs: "center", sm: "end" },
            width: { xs: 160, sm: 200, md: 280 },
            maxHeight: { xs: 180, md: 300 },
            height: "auto",
            objectFit: "contain",
          }}
        />
      ) : (
        <Box
          aria-hidden="true"
          sx={{
            position: "absolute",
            pointerEvents: "none",
            right: "var(--carrot-r)",
            width: "var(--carrot-w)",
            // Ordinateur et tablette : plus haute que le bandeau, elle déborde en haut et en bas.
            top: { xs: "auto", sm: -32, md: -48 },
            bottom: { xs: -24, sm: -40, md: -60 },
            height: { xs: 150, sm: "auto" },
          }}
        >
          {/* Une boîte autour de l'image : seule une boîte (pas une image) s'étire entre top et
              bottom. L'image la remplit en gardant ses proportions (contain), sans déformation. */}
          <Box
            component="img"
            src={CARROT_SRC}
            // Décorative : alt vide, ignorée par les lecteurs d'écran (le titre dit déjà tout).
            alt=""
            data-decor="carotte"
            sx={{ display: "block", width: "100%", height: "100%", objectFit: "contain" }}
          />
        </Box>
      )}
    </Box>
  );
}

/** Billet mis en avant : le dernier billet publié du blog. */
function FeaturedPost({
  base,
  post,
}: {
  base: string;
  post: NonNullable<PublicHome["latestPost"]>;
}) {
  const t = useTranslations("PublicSite.home");
  return (
    <Box
      component="section"
      aria-labelledby="billet"
      sx={{
        p: { xs: 2.5, md: 4 },
        borderRadius: SHAPE.medium,
        bgcolor: m3("primaryContainer"),
        color: m3("onPrimaryContainer"),
      }}
    >
      <Typography
        id="billet"
        variant="headlineLarge"
        component="h2"
        sx={{ color: m3("primary"), mb: 2.5 }}
      >
        {t("featuredPost")}
      </Typography>
      <Box
        component="article"
        sx={{
          display: "grid",
          gap: 3,
          alignItems: "center",
          gridTemplateColumns: {
            xs: "1fr",
            sm: post.imageUrl ? "minmax(0, 1fr) minmax(0, 1fr)" : "1fr",
          },
        }}
      >
        {post.imageUrl && (
          <Box
            component="img"
            src={post.imageUrl}
            alt={post.imageAlt}
            sx={{
              width: "100%",
              aspectRatio: "5 / 3",
              objectFit: "cover",
              borderRadius: SHAPE.small,
              display: "block",
            }}
          />
        )}
        <Box>
          <Typography variant="headlineSmall" component="h3">
            {post.title}
          </Typography>
          {post.publishedOn && (
            <Typography variant="bodySmall" component="p" sx={{ mt: 0.5 }}>
              {formatDate(atNoon(post.publishedOn), "d MMMM yyyy")}
            </Typography>
          )}
          {post.summary && (
            <Typography component="p" sx={{ mt: 1.5 }}>
              {post.summary}
            </Typography>
          )}
          <Button
            component={Link}
            nativeButton={false}
            href={`${base}${post.path}`}
            variant="contained"
            sx={{ mt: 2.5 }}
          >
            {t("readMore")}
            {/* « Lire la suite » ne dit pas de quoi : le titre du billet complète le lien. */}
            <Box component="span" sx={visuallyHidden}>
              {` : ${post.title}`}
            </Box>
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

/**
 * Prochaine distribution, sur une pancarte suspendue, avec le bouton pour rejoindre l'AMAP
 * (pas pour une personne connectée : fiche #185).
 */
function NextDistribution({
  base,
  next,
  showJoin,
}: {
  base: string;
  next: PublicHome["nextDistribution"];
  showJoin: boolean;
}) {
  const t = useTranslations("PublicSite.home");
  return (
    <Box component="section" aria-labelledby="prochaine-distribution">
      <DistributionSign>
        <Typography id="prochaine-distribution" variant="headlineMedium" component="h2">
          {t("nextDistribution")}
        </Typography>
        {next ? (
          <>
            <Typography
              component="p"
              aria-hidden
              sx={{
                fontWeight: 700,
                fontSize: { xs: "3rem", md: "4rem" },
                lineHeight: 1.1,
                my: 0.5,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatDate(atNoon(next.date), "dd/MM")}
            </Typography>
            <Typography component="p" sx={{ "&::first-letter": { textTransform: "uppercase" } }}>
              {t("distributionOn", {
                date: formatDate(atNoon(next.date), "EEEE d MMMM"),
                start: next.startTime,
                end: next.endTime,
              })}
            </Typography>
            {next.place && (
              <Typography component="p" variant="bodyMedium" sx={{ color: m3("onSurfaceVariant") }}>
                {next.place}
              </Typography>
            )}
          </>
        ) : (
          <Typography component="p" sx={{ my: 2 }}>
            {t("noDistribution")}
          </Typography>
        )}
        {showJoin && (
          <Button
            component={Link}
            nativeButton={false}
            href={`${base}/adherer`}
            variant="contained"
            size="large"
            sx={{ mt: 2, width: "100%" }}
          >
            {t("join")}
          </Button>
        )}
      </DistributionSign>
    </Box>
  );
}

/** Cartes des producteurs : catégorie, distance, illustration, nom et description courte. */
function Producers({ producers }: { producers: PublicHome["producers"] }) {
  const t = useTranslations("PublicSite.home");
  return (
    <Box component="section" aria-labelledby="producteurs">
      <Typography id="producteurs" variant="headlineLarge" component="h2" sx={{ mb: 3 }}>
        {t("producers")}
      </Typography>
      <Box
        component="ul"
        sx={{
          m: 0,
          p: 0,
          listStyle: "none",
          display: "grid",
          gap: 3,
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
        }}
      >
        {producers.map((p) => (
          <Box
            component="li"
            key={p.name}
            sx={{
              display: "flex",
              flexDirection: "column",
              // Cartes des producteurs : 8 px, pour ne pas ressembler à des bulles (fiche #182).
              borderRadius: SHAPE.small,
              border: 1,
              borderColor: m3("outlineVariant"),
              bgcolor: m3("surfaceContainerLowest"),
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                p: 1.5,
                borderBottom: 1,
                borderColor: m3("outlineVariant"),
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 1,
                  minHeight: 32,
                }}
              >
                {p.category ? (
                  <Typography
                    component="p"
                    variant="labelLarge"
                    sx={{
                      px: 1.25,
                      py: 0.5,
                      borderRadius: SHAPE.small,
                      bgcolor: m3("primary"),
                      color: m3("onPrimary"),
                      textTransform: "uppercase",
                    }}
                  >
                    {p.category}
                  </Typography>
                ) : (
                  <span />
                )}
                {p.distanceKm !== null && (
                  <Typography component="p" variant="bodyMedium" sx={{ whiteSpace: "nowrap" }}>
                    {t("distance", { km: p.distanceKm })}
                  </Typography>
                )}
              </Box>
              {/* Sa photo, ou le visuel par défaut de l'AMAP (le serveur choisit, fiche #182). */}
              <Box
                component="img"
                src={p.photoUrl}
                alt={p.photoAlt}
                sx={{
                  display: "block",
                  width: "100%",
                  aspectRatio: "1",
                  objectFit: "contain",
                  mt: 1,
                }}
              />
            </Box>
            <Box sx={{ p: 2 }}>
              <Typography variant="headlineSmall" component="h3">
                {p.name}
              </Typography>
              {p.shortDescription && (
                <Typography component="p" sx={{ mt: 1 }}>
                  {p.shortDescription}
                </Typography>
              )}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
