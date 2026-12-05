/**
 * Images des bandeaux d'en-tête (charte du 2026-11-26, story S14, section 8). Chaque AMAP peut
 * donner une image (personnage, illustration, simple icône) par famille d'écrans des espaces
 * admin et référent. Sans image pour une famille, le bandeau montre le logo de l'AMAP.
 *
 * Des familles plutôt qu'une image par écran : six images suffisent à varier l'interface, et
 * une petite AMAP n'aura pas à en préparer vingt-six.
 */
export const BANNER_GROUPS = [
  "dashboard", // tableaux de bord, réglages
  "households", // foyers et adhésions
  "producers", // producteurs, catalogues, bons de commande
  "planning", // distributions, permanences
  "money", // chèques, avoirs, signalements
  "communication", // emails, pages du site
] as const;

export type BannerGroup = (typeof BANNER_GROUPS)[number];

/**
 * Visuel enregistré d'une famille (colonne amap.banner_images) : l'adresse publique d'une image
 * déposée (comme depuis la story S14), ou une icône (fiche #198) : `{ icon: "material-symbols:…" }`.
 * Un seul des deux à la fois : choisir l'un remplace l'autre.
 */
export type StoredBannerVisual = string | { icon: string };

/** Visuels enregistrés pour une AMAP, par famille d'écrans. */
export type BannerImages = Partial<Record<BannerGroup, StoredBannerVisual>>;

/** Visuel d'un bandeau, une fois lu. */
export type BannerVisual = { kind: "image"; url: string } | { kind: "icon"; icon: string };

/** Jeu d'icônes autorisé (ADR 0062) : Material Symbols, cohérent avec Material Design 3. */
export const ICON_PREFIX = "material-symbols:";

/**
 * Identifiant d'icône valable, quant à sa forme : « material-symbols:nom-en-minuscules ».
 * Le serveur vérifie en plus que l'icône existe dans le jeu.
 */
export function isIconId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 80 &&
    value.startsWith(ICON_PREFIX) &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value.slice(ICON_PREFIX.length))
  );
}

/**
 * Lecture tolérante d'un visuel enregistré : une simple adresse est une image (valeurs déjà
 * enregistrées, sans reprise) ; une icône mal formée est ignorée.
 */
export function readBannerVisual(stored: unknown): BannerVisual | null {
  if (typeof stored === "string") return stored ? { kind: "image", url: stored } : null;
  if (typeof stored === "object" && stored !== null && "icon" in stored) {
    const icon = (stored as { icon: unknown }).icon;
    return isIconId(icon) ? { kind: "icon", icon } : null;
  }
  return null;
}

/** Adresse de l'image enregistrée (à supprimer du stockage quand on la remplace), ou null. */
export function storedImageUrl(stored: StoredBannerVisual | undefined): string | null {
  return typeof stored === "string" ? stored : null;
}

export function isBannerGroup(value: unknown): value is BannerGroup {
  return typeof value === "string" && (BANNER_GROUPS as readonly string[]).includes(value);
}

/** Premier segment après l'espace (« foyers » dans /hommesdeterre/admin/foyers/12) → famille. */
const SECTION_GROUPS: Record<string, BannerGroup> = {
  foyers: "households",
  producteurs: "producers",
  catalogue: "producers",
  "bons-de-commande": "producers",
  distributions: "planning",
  permanences: "planning",
  cheques: "money",
  avoirs: "money",
  signalements: "money",
  emails: "communication",
  pages: "communication",
};

/**
 * Famille d'écrans d'une adresse des espaces admin ou référent, ou null hors de ces espaces.
 * L'accueil de l'espace, les réglages, la reprise des données et tout écran non listé
 * reviennent au tableau de bord.
 */
export function bannerGroupFor(pathname: string): BannerGroup | null {
  // « /hommesdeterre/admin/foyers/12?x » → ["", "hommesdeterre", "admin", "foyers", "12"]
  const [, amap, space, section] = pathname.split(/[?#]/)[0]!.split("/");
  if (!amap || (space !== "admin" && space !== "referent")) return null;
  // Object.hasOwn : « constructor » ou « toString » ne sont pas des familles.
  return section && Object.hasOwn(SECTION_GROUPS, section) ? SECTION_GROUPS[section]! : "dashboard";
}

/**
 * Visuel du bandeau pour cette adresse : celui de sa famille (image ou icône), sinon le logo de
 * l'AMAP, sinon aucun. `T` : visuel déjà résolu par le serveur (icône dessinée).
 */
export function bannerVisualFor<T>(
  pathname: string,
  visuals: Partial<Record<BannerGroup, T>>,
  logo: T | null,
): T | null {
  const group = bannerGroupFor(pathname);
  return (group && visuals[group]) || logo;
}
