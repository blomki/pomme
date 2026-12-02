"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { heroTexts, type HomeHero, type HomeSections } from "@/domain/home-sections";
import { formatDate } from "@/i18n/dates";
import type { PublicHome } from "@/server/pages";

import { m3 } from "../theme/create-theme";
import { visuallyHidden } from "../visually-hidden";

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
}: {
  amap: { slug: string; name: string };
  /** Résumé de la page d'accueil : sous-titre du bandeau s'il n'en a pas. */
  summary: string;
  sections: HomeSections;
  home: PublicHome;
}) {
  const base = `/${amap.slug}`;
  const showPost = sections.featuredPost.visible && home.latestPost !== null;
  const showDistribution = sections.nextDistribution.visible;
  const { title, subtitle } = heroTexts(sections.hero, { amapName: amap.name, summary });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 4, md: 6 } }}>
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
              md: showPost && showDistribution ? "minmax(0, 2fr) minmax(260px, 1fr)" : "1fr",
            },
          }}
        >
          {showPost && <FeaturedPost base={base} post={home.latestPost!} />}
          {showDistribution && <NextDistribution base={base} next={home.nextDistribution} />}
        </Box>
      )}

      {sections.producers.visible && home.producers.length > 0 && (
        <Producers producers={home.producers} />
      )}
    </Box>
  );
}

/** Bandeau d'accueil : titre, sous-titre, et l'illustration de l'AMAP à droite. */
function Hero({ hero, title, subtitle }: { hero: HomeHero; title: string; subtitle: string }) {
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
        borderRadius: { xs: "24px", md: "32px" },
        color: m3("onSecondary"),
        // Dégradé de la couleur secondaire vers une teinte plus claire, derrière l'illustration.
        backgroundColor: m3("secondary"),
        backgroundImage: `radial-gradient(circle at 85% 50%, color-mix(in srgb, ${m3("secondaryContainer")} 55%, transparent) 0%, transparent 45%), linear-gradient(90deg, ${m3("secondary")} 0%, color-mix(in srgb, ${m3("secondary")} 75%, ${m3("secondaryContainer")}) 100%)`,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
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
      {hero.imageUrl && (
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
        borderRadius: "24px",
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
              borderRadius: "16px",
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

/** Prochaine distribution, en page de calendrier, avec le bouton pour rejoindre l'AMAP. */
function NextDistribution({ base, next }: { base: string; next: PublicHome["nextDistribution"] }) {
  const t = useTranslations("PublicSite.home");
  return (
    <Box
      component="section"
      aria-labelledby="prochaine-distribution"
      sx={{
        position: "relative",
        mt: 2,
        px: 3,
        pt: 5,
        pb: 3,
        textAlign: "center",
        borderRadius: "16px",
        border: 3,
        borderColor: m3("outline"),
        bgcolor: m3("surfaceContainerLowest"),
        color: m3("onSurface"),
        boxShadow: `6px 6px 0 ${m3("outlineVariant")}`,
      }}
    >
      {/* Les deux anneaux du calendrier : décor. */}
      <Box aria-hidden sx={{ position: "absolute", top: -18, left: 0, right: 0 }}>
        {["25%", "75%"].map((left) => (
          <Box
            key={left}
            sx={{
              position: "absolute",
              left,
              width: 14,
              height: 36,
              ml: "-7px",
              borderRadius: 7,
              border: 3,
              borderColor: m3("outline"),
              bgcolor: m3("surfaceContainerHigh"),
            }}
          />
        ))}
      </Box>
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
              fontSize: { xs: "3.5rem", md: "4.5rem" },
              lineHeight: 1.1,
              my: 1,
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
            <Typography component="p" variant="bodyMedium" color="text.secondary">
              {next.place}
            </Typography>
          )}
        </>
      ) : (
        <Typography component="p" sx={{ my: 2 }}>
          {t("noDistribution")}
        </Typography>
      )}
      <Button
        component={Link}
        nativeButton={false}
        href={`${base}/adherer`}
        variant="contained"
        size="large"
        sx={{ mt: 2.5, width: "100%" }}
      >
        {t("join")}
      </Button>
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
              borderRadius: "16px",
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
                      borderRadius: 2,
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
              {p.photoUrl && (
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
              )}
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
