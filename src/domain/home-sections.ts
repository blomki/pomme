/**
 * Accueil du site public en sections (story H5, ADR 0054). L'application dessine les sections,
 * dans un ordre fixe ; l'admin n'en remplit que le contenu et choisit d'afficher ou de masquer
 * chacune. Pourquoi pas une mise en page libre : la maquette dépasse ce que l'éditeur de texte
 * permet, et laisser composer la page risquerait de casser le design.
 *
 * Seul le bandeau a du contenu saisi ; les trois autres sections se remplissent toutes seules
 * (dernier billet du blog, prochaine distribution, producteurs actifs).
 */

/** Ordre fixe des sections, de haut en bas. */
export const HOME_SECTION_KEYS = ["hero", "latestPost", "nextDistribution", "producers"] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];

export type HomeSections = {
  hero: {
    visible: boolean;
    /** Vide : le nom de l'AMAP. */
    title: string;
    /** Vide : le résumé de la page d'accueil. */
    subtitle: string;
    /** Illustration à droite du bandeau (stockage de Pomme), facultative. */
    imageUrl: string | null;
    /** Vide : illustration décorative, ignorée par les lecteurs d'écran. */
    imageAlt: string;
  };
  latestPost: { visible: boolean };
  nextDistribution: { visible: boolean };
  producers: { visible: boolean };
};

export const HOME_SECTION_LIMITS = { title: 80, subtitle: 300, imageAlt: 150 } as const;

/** Accueil d'une AMAP qui n'a encore rien réglé : toutes les sections, bandeau sans texte. */
export const DEFAULT_HOME_SECTIONS: HomeSections = {
  hero: { visible: true, title: "", subtitle: "", imageUrl: null, imageAlt: "" },
  latestPost: { visible: true },
  nextDistribution: { visible: true },
  producers: { visible: true },
};

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const asText = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const asVisible = (value: unknown) => (isObject(value) ? value.visible !== false : true);

export type HomeSectionsProblem =
  | { field: "heroTitle" | "heroSubtitle" | "heroImageAlt"; problem: "too_long" }
  | { field: "heroImageUrl"; problem: "invalid" };

/**
 * Contenu envoyé par le formulaire « Sections de l'accueil » : textes nettoyés (espaces en
 * trop), longueurs contrôlées, illustration acceptée seulement si elle vient du stockage de
 * Pomme. Une section absente reste affichée.
 *
 * @param imageOrigin début d'adresse des images permises (le stockage), ou null
 */
export function parseHomeSections(
  input: unknown,
  imageOrigin: string | null,
): { sections: HomeSections } | { problems: HomeSectionsProblem[] } {
  const source = isObject(input) ? input : {};
  const hero = isObject(source.hero) ? source.hero : {};
  const title = asText(hero.title);
  const subtitle = asText(hero.subtitle);
  const imageAlt = asText(hero.imageAlt);
  const imageUrl = asText(hero.imageUrl) || null;

  const problems: HomeSectionsProblem[] = [];
  if (title.length > HOME_SECTION_LIMITS.title) {
    problems.push({ field: "heroTitle", problem: "too_long" });
  }
  if (subtitle.length > HOME_SECTION_LIMITS.subtitle) {
    problems.push({ field: "heroSubtitle", problem: "too_long" });
  }
  if (imageAlt.length > HOME_SECTION_LIMITS.imageAlt) {
    problems.push({ field: "heroImageAlt", problem: "too_long" });
  }
  if (imageUrl && (!imageOrigin || !imageUrl.startsWith(imageOrigin))) {
    problems.push({ field: "heroImageUrl", problem: "invalid" });
  }
  if (problems.length > 0) return { problems };

  return {
    sections: {
      hero: {
        visible: asVisible(source.hero),
        title,
        subtitle,
        imageUrl,
        // Sans illustration, un texte alternatif n'a pas de sens.
        imageAlt: imageUrl ? imageAlt : "",
      },
      latestPost: { visible: asVisible(source.latestPost) },
      nextDistribution: { visible: asVisible(source.nextDistribution) },
      producers: { visible: asVisible(source.producers) },
    },
  };
}

/**
 * Sections enregistrées, telles que la base les rend (null pour une page d'accueil jamais
 * réglée). Ce qui manque prend la valeur par défaut, sans rien refuser : la lecture du site
 * public ne doit pas échouer.
 */
export function readHomeSections(stored: unknown): HomeSections {
  if (!isObject(stored)) return DEFAULT_HOME_SECTIONS;
  const hero = isObject(stored.hero) ? stored.hero : {};
  const imageUrl = asText(hero.imageUrl) || null;
  return {
    hero: {
      visible: asVisible(stored.hero),
      title: asText(hero.title),
      subtitle: asText(hero.subtitle),
      imageUrl,
      imageAlt: imageUrl ? asText(hero.imageAlt) : "",
    },
    latestPost: { visible: asVisible(stored.latestPost) },
    nextDistribution: { visible: asVisible(stored.nextDistribution) },
    producers: { visible: asVisible(stored.producers) },
  };
}

/**
 * Titre et sous-titre du bandeau : ceux saisis, sinon le nom de l'AMAP, et le résumé de la page
 * ou, à défaut, le début de son ancien texte. Pourquoi ce dernier recours : avant les sections,
 * l'accueil affichait un texte libre ; une AMAP qui l'avait rempli garde ainsi son message.
 */
export function heroTexts(
  hero: HomeSections["hero"],
  fallback: { amapName: string; summary: string; text?: string },
): { title: string; subtitle: string } {
  const text = (fallback.text ?? "").trim();
  const max = HOME_SECTION_LIMITS.subtitle;
  const shortText = text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
  return {
    title: hero.title || fallback.amapName,
    subtitle: hero.subtitle || fallback.summary.trim() || shortText,
  };
}

/**
 * Date de la prochaine distribution sur le calendrier : jour et mois sur deux chiffres
 * (« 2026-11-05 » → « 05/11 »).
 */
export function calendarDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}
