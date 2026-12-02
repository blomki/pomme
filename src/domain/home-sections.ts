/**
 * Accueil du site public en sections (fiche #174, ADR 0054). La mise en page est celle de
 * l'application ; l'admin ne choisit que le contenu du bandeau et les sections à afficher.
 *
 * Pourquoi des sections fixes plutôt qu'un éditeur de mise en page : le design de l'accueil
 * (bandeau illustré, calendrier, cartes) dépasse ce qu'un éditeur de texte sait faire, et un
 * formulaire simple ne peut pas « casser » la page.
 */

/** Sections de l'accueil, dans l'ordre d'affichage. */
export const HOME_SECTION_KEYS = ["hero", "featuredPost", "nextDistribution", "producers"] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];

export type HomeHero = {
  visible: boolean;
  /** Vide : le nom de l'AMAP. */
  title: string;
  /** Vide : le résumé de la page d'accueil. */
  subtitle: string;
  /** Illustration à droite du bandeau (adresse publique dans le stockage), ou null. */
  imageUrl: string | null;
  /** Vide : illustration décorative, ignorée par les lecteurs d'écran. */
  imageAlt: string;
};

/**
 * Contenu des sections. Le billet, la distribution et les producteurs sont remplis par
 * l'application : seul leur affichage se règle.
 */
export type HomeSections = {
  hero: HomeHero;
  featuredPost: { visible: boolean };
  nextDistribution: { visible: boolean };
  producers: { visible: boolean };
};

export const HOME_SECTION_LIMITS = {
  heroTitle: 80,
  heroSubtitle: 300,
  imageAlt: 150,
} as const;

/** Toutes les sections affichées, bandeau sans texte propre : l'accueil d'une AMAP nouvelle. */
export const DEFAULT_HOME_SECTIONS: HomeSections = {
  hero: { visible: true, title: "", subtitle: "", imageUrl: null, imageAlt: "" },
  featuredPost: { visible: true },
  nextDistribution: { visible: true },
  producers: { visible: true },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value : "");
const flag = (value: unknown) => (typeof value === "boolean" ? value : true);

/**
 * Lit les sections enregistrées (colonne JSON) : ce qui manque ou n'a pas le bon type prend la
 * valeur par défaut. Une page d'accueil créée avant les sections s'affiche donc entière.
 *
 * @example readHomeSections({}) // DEFAULT_HOME_SECTIONS
 */
export function readHomeSections(stored: unknown): HomeSections {
  const raw = isRecord(stored) ? stored : {};
  const section = (key: HomeSectionKey) => (isRecord(raw[key]) ? raw[key] : {});
  const hero = section("hero");
  return {
    hero: {
      visible: flag(hero.visible),
      title: text(hero.title),
      subtitle: text(hero.subtitle),
      imageUrl: typeof hero.imageUrl === "string" && hero.imageUrl !== "" ? hero.imageUrl : null,
      imageAlt: text(hero.imageAlt),
    },
    featuredPost: { visible: flag(section("featuredPost").visible) },
    nextDistribution: { visible: flag(section("nextDistribution").visible) },
    producers: { visible: flag(section("producers").visible) },
  };
}

export type HomeSectionsProblem =
  | { field: "heroTitle" | "heroSubtitle" | "heroImageAlt"; problem: "too_long" }
  | { field: "heroImageUrl"; problem: "invalid" };

/**
 * Contrôle des sections saisies : longueurs, et illustration venue du stockage de Pomme
 * (`imageOrigin`, début d'adresse permis ; null : aucune image permise).
 */
export function checkHomeSections(
  sections: HomeSections,
  imageOrigin: string | null,
): HomeSectionsProblem[] {
  const problems: HomeSectionsProblem[] = [];
  const { hero } = sections;
  if (hero.title.trim().length > HOME_SECTION_LIMITS.heroTitle) {
    problems.push({ field: "heroTitle", problem: "too_long" });
  }
  if (hero.subtitle.trim().length > HOME_SECTION_LIMITS.heroSubtitle) {
    problems.push({ field: "heroSubtitle", problem: "too_long" });
  }
  if (hero.imageAlt.trim().length > HOME_SECTION_LIMITS.imageAlt) {
    problems.push({ field: "heroImageAlt", problem: "too_long" });
  }
  if (hero.imageUrl && (!imageOrigin || !hero.imageUrl.startsWith(imageOrigin))) {
    problems.push({ field: "heroImageUrl", problem: "invalid" });
  }
  return problems;
}

/** Sections prêtes à enregistrer : textes sans espaces autour. */
export function cleanHomeSections(sections: HomeSections): HomeSections {
  const { hero } = sections;
  return {
    ...sections,
    hero: {
      ...hero,
      title: hero.title.trim(),
      subtitle: hero.subtitle.trim(),
      imageAlt: hero.imageUrl ? hero.imageAlt.trim() : "",
    },
  };
}

/**
 * Textes du bandeau : ceux saisis, sinon le nom de l'AMAP et le résumé de l'accueil.
 *
 * @example heroTexts(hero, { amapName: "AMAP de Cambremer", summary: "" }).title // "AMAP de Cambremer"
 */
export function heroTexts(
  hero: HomeHero,
  fallback: { amapName: string; summary: string },
): { title: string; subtitle: string } {
  return {
    title: hero.title.trim() || fallback.amapName,
    subtitle: hero.subtitle.trim() || fallback.summary.trim(),
  };
}
