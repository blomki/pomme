"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { calendarDate, heroTexts, type HomeSections } from "@/domain/home-sections";
import { formatDate } from "@/i18n/dates";
import type { PublicHome as PublicHomeData } from "@/server/pages";

import { m3 } from "../theme/create-theme";
import { visuallyHidden } from "../visually-hidden";

const longDay = (date: string) => formatDate(`${date}T12:00:00Z`, "EEEE d MMMM yyyy");

/**
 * Accueil du site public d'une AMAP (story H5, ADR 0054) : des sections conçues par
 * l'application, dans un ordre fixe — bandeau, billet mis en avant et prochaine distribution
 * côte à côte, puis les producteurs. L'admin n'en remplit que le contenu et masque celles dont
 * il ne veut pas ; une section automatique sans données ne s'affiche pas (la prochaine
 * distribution, elle, dit qu'elle sera bientôt annoncée, et garde le bouton d'adhésion).
 *
 * Couleurs : rôles M3 du thème de l'AMAP seulement, pour suivre ses couleurs et le mode sombre.
 */
export function PublicHome({
  amap,
  summary,
  text,
  sections,
  home,
}: {
  amap: { slug: string; name: string };
  /** Résumé de la page d'accueil, sinon son ancien texte : sous-titre du bandeau par défaut. */
  summary: string;
  text: string;
  sections: HomeSections;
  home: PublicHomeData;
}) {
  const t = useTranslations("PublicSite");
  const base = `/${amap.slug}`;
  const post = sections.latestPost.visible ? home.latestPost : null;
  const showDistribution = sections.nextDistribution.visible;
  const producers = sections.producers.visible ? home.producers : [];

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 4, md: 6 } }}>
      {sections.hero.visible ? (
        <Hero
          hero={sections.hero}
          texts={heroTexts(sections.hero, { amapName: amap.name, summary, text })}
        />
      ) : (
        // Sans bandeau, la page garde un titre de niveau 1 pour les lecteurs d'écran.
        <Typography variant="h1" sx={visuallyHidden}>
          {amap.name}
        </Typography>
      )}

      {(post || showDistribution) && (
        <Box
          sx={{
            display: "grid",
            gap: 4,
            alignItems: "start",
            gridTemplateColumns: {
              xs: "1fr",
              md: post && showDistribution ? "minmax(0, 2fr) minmax(0, 1fr)" : "1fr",
            },
          }}
        >
          {post && <FeaturedPost base={base} post={post} />}
          {showDistribution && (
            <DistributionCalendar
              base={base}
              next={home.nextDistribution}
              joinLabel={t("joinAmap")}
              alone={!post}
            />
          )}
        </Box>
      )}

      {producers.length > 0 && (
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
              <ProducerCard key={p.name} producer={p} />
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}

/** Bandeau d'accueil : titre, sous-titre, illustration à droite, fond dégradé du thème. */
function Hero({
  hero,
  texts,
}: {
  hero: HomeSections["hero"];
  texts: { title: string; subtitle: string };
}) {
  return (
    <Box
      component="section"
      aria-labelledby="bandeau-accueil"
      sx={{
        position: "relative",
        overflow: "hidden",
        borderRadius: 5,
        px: { xs: 3, md: 6 },
        py: { xs: 4, md: 6 },
        color: m3("onPrimary"),
        // Le texte reste sur la partie la plus foncée (à gauche) ; le dégradé s'éclaircit vers
        // l'illustration. Sur téléphone, fond uni : le texte occupe toute la largeur.
        bgcolor: m3("primary"),
        backgroundImage: {
          md: `linear-gradient(100deg, ${m3("primary")} 0%, ${m3("primary")} 50%, color-mix(in srgb, ${m3("primary")} 60%, ${m3("primaryContainer")}) 100%)`,
        },
        display: "grid",
        gap: 3,
        alignItems: "center",
        gridTemplateColumns: {
          xs: "1fr",
          md: hero.imageUrl ? "minmax(0, 3fr) minmax(0, 2fr)" : "1fr",
        },
      }}
    >
      <Box>
        <Typography
          id="bandeau-accueil"
          variant="displayMedium"
          component="h1"
          sx={{ fontSize: { xs: "2.25rem", md: undefined } }}
        >
          {texts.title}
        </Typography>
        {texts.subtitle && (
          <Typography
            variant="bodyLarge"
            component="p"
            sx={{ mt: 2, fontSize: "1.25rem", maxWidth: "40ch" }}
          >
            {texts.subtitle}
          </Typography>
        )}
      </Box>
      {hero.imageUrl && (
        <Box
          component="img"
          src={hero.imageUrl}
          // Texte alternatif vide : illustration décorative, ignorée par les lecteurs d'écran.
          alt={hero.imageAlt}
          sx={{
            justifySelf: "center",
            width: "100%",
            maxWidth: { xs: 220, md: 360 },
            maxHeight: { xs: 200, md: 320 },
            objectFit: "contain",
            display: "block",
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
  post: NonNullable<PublicHomeData["latestPost"]>;
}) {
  const t = useTranslations("PublicSite");
  return (
    <Paper
      component="section"
      aria-labelledby="billet"
      elevation={0}
      sx={{
        p: { xs: 3, md: 4 },
        borderRadius: 4,
        bgcolor: m3("secondaryContainer"),
        color: m3("onSecondaryContainer"),
      }}
    >
      <Typography id="billet" variant="headlineLarge" component="h2" sx={{ mb: 3 }}>
        {t("latestPostTitle")}
      </Typography>
      <Box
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
              borderRadius: 4,
              display: "block",
            }}
          />
        )}
        <Box>
          <Typography variant="headlineSmall" component="h3">
            {post.title}
          </Typography>
          {post.publishedOn && (
            <Typography variant="bodyMedium" component="p" sx={{ mt: 0.5 }}>
              {t("publishedOn", { date: longDay(post.publishedOn) })}
            </Typography>
          )}
          {post.summary && (
            <Typography variant="bodyLarge" component="p" sx={{ mt: 1.5 }}>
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
            <Box component="span" sx={visuallyHidden}>
              {` : ${post.title}`}
            </Box>
          </Button>
        </Box>
      </Box>
    </Paper>
  );
}

/** Prochaine distribution, en forme de page de calendrier, avec le bouton d'adhésion. */
function DistributionCalendar({
  base,
  next,
  joinLabel,
  alone,
}: {
  base: string;
  next: PublicHomeData["nextDistribution"];
  joinLabel: string;
  /** Seule sur sa ligne (pas de billet) : la carte ne s'étire pas sur toute la largeur. */
  alone: boolean;
}) {
  const t = useTranslations("PublicSite");
  const ring = {
    position: "absolute",
    top: -14,
    width: 12,
    height: 30,
    borderRadius: 6,
    border: 3,
    borderColor: m3("outline"),
    bgcolor: m3("surfaceContainerLowest"),
  } as const;
  return (
    <Paper
      component="section"
      aria-labelledby="prochaine-distribution"
      variant="outlined"
      sx={{
        position: "relative",
        overflow: "visible",
        mt: 2,
        px: 3,
        pt: 5,
        pb: 3,
        borderWidth: 2,
        borderColor: m3("outline"),
        borderRadius: 2,
        bgcolor: m3("surfaceContainerLowest"),
        textAlign: "center",
        width: "100%",
        maxWidth: alone ? 400 : undefined,
        justifySelf: "center",
      }}
    >
      {/* Anneaux de la page de calendrier : simple décor. */}
      <Box aria-hidden sx={{ ...ring, left: "22%" }} />
      <Box aria-hidden sx={{ ...ring, right: "22%" }} />
      <Typography id="prochaine-distribution" variant="headlineMedium" component="h2">
        {t("nextDistribution")}
      </Typography>
      {next ? (
        <>
          {/* La date complète suit en toutes lettres : le grand « 05/11 » est masqué aux
              lecteurs d'écran, qui le liraient mal. */}
          <Typography
            aria-hidden
            variant="displayLarge"
            component="p"
            sx={{
              my: 1,
              fontSize: { xs: "3.5rem", md: "4.5rem" },
              lineHeight: 1.1,
              fontWeight: 700,
            }}
          >
            {calendarDate(next.date)}
          </Typography>
          <Typography
            variant="bodyLarge"
            component="p"
            sx={{ "&::first-letter": { textTransform: "uppercase" } }}
          >
            {t("distributionOn", {
              date: longDay(next.date),
              start: next.startTime,
              end: next.endTime,
            })}
          </Typography>
          {next.place && (
            <Typography variant="bodyLarge" component="p" sx={{ color: m3("onSurfaceVariant") }}>
              {next.place}
            </Typography>
          )}
        </>
      ) : (
        <Typography variant="bodyLarge" component="p" sx={{ my: 2 }}>
          {t("noDistribution")}
        </Typography>
      )}
      <Button
        component={Link}
        nativeButton={false}
        href={`${base}/adherer`}
        variant="contained"
        size="large"
        sx={{ mt: 2.5 }}
      >
        {joinLabel}
      </Button>
    </Paper>
  );
}

/** Carte d'un producteur : catégorie en pastille, distance, illustration entière, nom, texte. */
function ProducerCard({ producer }: { producer: PublicHomeData["producers"][number] }) {
  const t = useTranslations("PublicSite");
  return (
    <Paper
      component="li"
      variant="outlined"
      sx={{ borderRadius: 3, p: 2.5, display: "flex", flexDirection: "column", gap: 1.5 }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 1,
          minHeight: 32,
        }}
      >
        {producer.category && (
          <Box
            component="span"
            sx={{
              px: 1.5,
              py: 0.5,
              borderRadius: 2,
              bgcolor: m3("tertiary"),
              color: m3("onTertiary"),
              typography: "labelLarge",
              textTransform: "uppercase",
            }}
          >
            {producer.category}
          </Box>
        )}
        {producer.distanceKm !== null && (
          <Typography
            variant="bodyMedium"
            component="span"
            sx={{ ml: "auto", whiteSpace: "nowrap" }}
          >
            <Box component="span" sx={visuallyHidden}>
              {t("distanceLabel")}
            </Box>
            {t("distance", { km: producer.distanceKm })}
          </Typography>
        )}
      </Box>
      {producer.photoUrl && (
        <Box
          component="img"
          src={producer.photoUrl}
          alt={producer.photoAlt}
          // Illustration en entier (pas recadrée) : les dessins des producteurs ont des bords.
          sx={{ width: "100%", height: 200, objectFit: "contain", display: "block" }}
        />
      )}
      <Typography variant="headlineSmall" component="h3">
        {producer.name}
      </Typography>
      {producer.shortDescription && (
        <Typography variant="bodyLarge" component="p">
          {producer.shortDescription}
        </Typography>
      )}
    </Paper>
  );
}
