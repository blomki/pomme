import { eq } from "drizzle-orm";
import { z } from "zod";

import type { Transaction } from "@/db/client";
import type { AmapContext } from "@/db/context";
import { amap, type AmapSettings, type AmapTheme } from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import {
  checkAmapParameters,
  checkAmapSettings,
  effectiveParameters,
  isAmapParameter,
  type AmapParameter,
  type AmapParameterProblem,
  type AmapSettingsProblem,
} from "@/domain/amap-settings";
import {
  BANNER_GROUPS,
  isBannerGroup,
  readBannerVisual,
  storedImageUrl,
  type BannerGroup,
  type BannerImages,
} from "@/domain/banner-images";
import { checkSocialLinks, type SocialLinkProblem, type SocialLinks } from "@/domain/social-links";
import { checkUpload, IMAGE_USAGES, MAX_UPLOAD_BYTES, type UploadProblem } from "@/domain/images";
import { HEADING_FONTS, resolveThemeConfig, type HeadingFont } from "@/ui/theme/key-colors";

import { writeAuditLog } from "./audit";
import { requireRole } from "./auth/require-role";
import { reencodeImage } from "./files/images";
import { iconSvg, searchIcons, type IconSvg } from "./icons";
import type { FileStore } from "./files/storage";

// Réglages de l'AMAP (story A4, ADR 0032), réservés à ses administrateurs (requireRole, et la
// Row Level Security ne laisse modifier que l'AMAP courante). Chaque modification est
// journalisée, avec l'avant et l'après. L'adresse (slug) ne se change pas ici.

export type AmapSettingsView = {
  name: string;
  slug: string;
  logoUrl: string | null;
  /** Visuels des bandeaux, par famille d'écrans : image (story S14) ou icône (fiche #198). */
  bannerImages: BannerImages;
  /** Dessin des icônes choisies, pour leur aperçu dans les réglages. */
  bannerIcons: Partial<Record<BannerGroup, IconSvg>>;
  colors: { primary: string; secondary: string; tertiary: string };
  headingFont: HeadingFont;
  contactEmail: string;
  /** Réseaux sociaux (fiche #175), affichés dans le pied de page du site public. */
  socialLinks: SocialLinks;
  /** Visuel des producteurs sans photo (fiche #182) ; null : le panier de Pomme. */
  defaultProducerPhotoUrl: string | null;
};

async function loadAmap(tx: Transaction, ctx: AmapContext) {
  const [row] = await tx.select().from(amap).where(eq(amap.id, ctx.amapId!));
  if (!row) throw new Error("AMAP courante introuvable.");
  return row;
}

export async function getAmapSettings(
  tx: Transaction,
  ctx: AmapContext,
): Promise<AmapSettingsView> {
  await requireRole(tx, ctx, ["admin"]);
  const row = await loadAmap(tx, ctx);
  // Couleurs enregistrées, complétées par celles de la plateforme si elles manquent.
  const theme = resolveThemeConfig(row.theme);
  return {
    name: row.name,
    slug: row.slug,
    logoUrl: row.logoUrl,
    bannerImages: row.bannerImages,
    bannerIcons: await bannerIconsOf(row.bannerImages),
    colors: {
      primary: theme.keyColors.primary,
      secondary: theme.keyColors.secondary,
      tertiary: theme.keyColors.tertiary,
    },
    headingFont: theme.headingFont,
    contactEmail: row.contactEmail ?? "",
    socialLinks: row.socialLinks,
    defaultProducerPhotoUrl: row.defaultProducerPhotoUrl,
  };
}

const schema = z.object({
  name: z.string(),
  primary: z.string().trim(),
  secondary: z.string().trim(),
  tertiary: z.string().trim(),
  headingFont: z.enum(HEADING_FONTS),
  contactEmail: z.union([z.literal(""), z.email()]),
  // Facultatives : contrôlées ensuite par checkSocialLinks (https, domaine du réseau).
  facebook: z.string().default(""),
  instagram: z.string().default(""),
  youtube: z.string().default(""),
});

export type SaveSettingsProblem =
  | AmapSettingsProblem
  | SocialLinkProblem
  | { field: "contactEmail" | "headingFont"; problem: "invalid" };

export type SaveSettingsResult =
  { status: "saved" } | { status: "invalid"; problems: SaveSettingsProblem[] };

/** Enregistre le nom, le thème et l'email de contact ; journalisé. */
export async function saveAmapSettings(
  tx: Transaction,
  ctx: AmapContext,
  input: unknown,
): Promise<SaveSettingsResult> {
  await requireRole(tx, ctx, ["admin"]);
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const problems = parsed.error.issues.flatMap((issue): SaveSettingsProblem[] => {
      const field = issue.path[0];
      return field === "contactEmail" || field === "headingFont"
        ? [{ field, problem: "invalid" }]
        : [];
    });
    return { status: "invalid", problems };
  }
  const data = parsed.data;
  const social = checkSocialLinks(data);
  const problems: SaveSettingsProblem[] = [
    ...checkAmapSettings({
      name: data.name,
      colors: { primary: data.primary, secondary: data.secondary, tertiary: data.tertiary },
    }),
    ...social.problems,
  ];
  if (problems.length > 0) return { status: "invalid", problems };

  const before = await loadAmap(tx, ctx);
  const theme: AmapTheme = {
    ...before.theme,
    primary: data.primary.toLowerCase(),
    secondary: data.secondary.toLowerCase(),
    tertiary: data.tertiary.toLowerCase(),
    headingFont: data.headingFont,
  };
  const contactEmail = data.contactEmail.trim().toLowerCase() || null;
  await tx
    .update(amap)
    .set({ name: data.name.trim(), theme, contactEmail, socialLinks: social.links })
    .where(eq(amap.id, ctx.amapId!));
  await writeAuditLog(tx, ctx, {
    entityType: "amap",
    entityId: ctx.amapId!,
    action: "update_settings",
    before: {
      name: before.name,
      theme: before.theme,
      contactEmail: before.contactEmail,
      socialLinks: before.socialLinks,
    },
    after: { name: data.name.trim(), theme, contactEmail, socialLinks: social.links },
  });
  return { status: "saved" };
}

/** Paramètres de l'AMAP, valeurs par défaut comprises (réservé aux admins). */
export async function getAmapParameters(
  tx: Transaction,
  ctx: AmapContext,
): Promise<Record<AmapParameter, number>> {
  await requireRole(tx, ctx, ["admin"]);
  const row = await loadAmap(tx, ctx);
  return effectiveParameters(row.settings);
}

export type SaveParametersResult =
  { status: "saved" } | { status: "invalid"; problems: AmapParameterProblem[] };

/**
 * Enregistre quelques paramètres de l'AMAP (ADR 0051) : chaque page règle ceux de son thème
 * (Commandes : rappel avant clôture ; Foyers : alerte de fin d'adhésion…). Les paramètres non
 * envoyés gardent leur valeur. Une clé inconnue, ou aucun paramètre, est refusée. Journalisé.
 */
export async function saveAmapParameters(
  tx: Transaction,
  ctx: AmapContext,
  input: unknown,
): Promise<SaveParametersResult> {
  await requireRole(tx, ctx, ["admin"]);
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { status: "invalid", problems: [] };
  }
  const entries = Object.entries(input);
  if (entries.length === 0 || !entries.every(([key]) => isAmapParameter(key))) {
    return { status: "invalid", problems: [] };
  }
  // Un champ vide devient NaN (et non 0, que Number("") donnerait) : il sera refusé.
  const parameters = Object.fromEntries(
    entries.map(([key, value]) => [
      key,
      typeof value === "number"
        ? value
        : typeof value === "string" && value.trim() !== ""
          ? Number(value)
          : Number.NaN,
    ]),
  ) as Partial<Record<AmapParameter, number>>;
  const problems = checkAmapParameters(parameters);
  if (problems.length > 0) return { status: "invalid", problems };

  const before = await loadAmap(tx, ctx);
  const settings: AmapSettings = { ...before.settings, ...parameters };
  await tx.update(amap).set({ settings }).where(eq(amap.id, ctx.amapId!));
  const previous = effectiveParameters(before.settings);
  await writeAuditLog(tx, ctx, {
    entityType: "amap",
    entityId: ctx.amapId!,
    action: "update_parameters",
    before: Object.fromEntries(
      Object.keys(parameters).map((k) => [k, previous[k as AmapParameter]]),
    ),
    after: parameters,
  });
  return { status: "saved" };
}

export type SaveLogoResult =
  | {
      status: "saved";
      logoUrl: string;
      /** Ancien logo, à supprimer du stockage une fois la transaction validée. */
      previousUrl: string | null;
    }
  | { status: UploadProblem | "no_file" | "unavailable" };

/**
 * Enregistre le logo : type et taille contrôlés, image ré-encodée (512 points au plus), stockée
 * hors du serveur web. Journalisé. Le texte alternatif du logo est le nom de l'AMAP.
 */
export async function saveAmapLogo(
  tx: Transaction,
  ctx: AmapContext,
  input: { file: Blob | null },
  store: FileStore | null,
): Promise<SaveLogoResult> {
  await requireRole(tx, ctx, ["admin"]);
  if (!store) return { status: "unavailable" };
  if (!input.file || input.file.size === 0) return { status: "no_file" };
  if (input.file.size > MAX_UPLOAD_BYTES) return { status: "too_large" };
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const problem = checkUpload({ size: bytes.length, head: bytes.subarray(0, 16) });
  if (problem) return { status: problem };
  let image;
  try {
    image = await reencodeImage(bytes, "amap_logo");
  } catch {
    return { status: "not_image" };
  }
  const before = await loadAmap(tx, ctx);
  const key = `${IMAGE_USAGES.amap_logo.folder}/${uuidv7()}.webp`;
  await store.put(key, image.body, image.contentType);
  const logoUrl = store.publicUrl(key);
  try {
    await tx.update(amap).set({ logoUrl }).where(eq(amap.id, ctx.amapId!));
    await writeAuditLog(tx, ctx, {
      entityType: "amap",
      entityId: ctx.amapId!,
      action: "update_logo",
      before: { logoUrl: before.logoUrl },
      after: { logoUrl },
    });
  } catch (error) {
    // Pas d'orphelin dans le stockage si l'enregistrement échoue.
    await store.delete(key).catch(() => undefined);
    throw error;
  }
  return { status: "saved", logoUrl, previousUrl: before.logoUrl };
}

/** Retire le logo ; journalisé. L'image est supprimée du stockage après la transaction. */
export async function removeAmapLogo(
  tx: Transaction,
  ctx: AmapContext,
): Promise<{ status: "removed"; previousUrl: string | null }> {
  await requireRole(tx, ctx, ["admin"]);
  const before = await loadAmap(tx, ctx);
  await tx.update(amap).set({ logoUrl: null }).where(eq(amap.id, ctx.amapId!));
  await writeAuditLog(tx, ctx, {
    entityType: "amap",
    entityId: ctx.amapId!,
    action: "remove_logo",
    before: { logoUrl: before.logoUrl },
    after: { logoUrl: null },
  });
  return { status: "removed", previousUrl: before.logoUrl };
}

export type SaveBannerImageResult =
  | {
      status: "saved";
      url: string;
      /** Image remplacée, à supprimer du stockage une fois la transaction validée. */
      previousUrl: string | null;
    }
  | { status: UploadProblem | "no_file" | "unavailable" | "invalid" };

/**
 * Enregistre l'image du bandeau d'une famille d'écrans (story S14, ADR 0049) : mêmes contrôles
 * et même ré-encodage que le logo, 512 points au plus. Journalisé.
 */
export async function saveBannerImage(
  tx: Transaction,
  ctx: AmapContext,
  input: { group: unknown; file: Blob | null },
  store: FileStore | null,
): Promise<SaveBannerImageResult> {
  await requireRole(tx, ctx, ["admin"]);
  if (!isBannerGroup(input.group)) return { status: "invalid" };
  const group: BannerGroup = input.group;
  if (!store) return { status: "unavailable" };
  if (!input.file || input.file.size === 0) return { status: "no_file" };
  if (input.file.size > MAX_UPLOAD_BYTES) return { status: "too_large" };
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const problem = checkUpload({ size: bytes.length, head: bytes.subarray(0, 16) });
  if (problem) return { status: problem };
  let image;
  try {
    image = await reencodeImage(bytes, "banner_image");
  } catch {
    return { status: "not_image" };
  }
  const before = await loadAmap(tx, ctx);
  const key = `${IMAGE_USAGES.banner_image.folder}/${uuidv7()}.webp`;
  await store.put(key, image.body, image.contentType);
  const url = store.publicUrl(key);
  // Une icône remplacée par l'image n'a rien à supprimer du stockage.
  const previousUrl = storedImageUrl(before.bannerImages[group]);
  try {
    await tx
      .update(amap)
      .set({ bannerImages: { ...before.bannerImages, [group]: url } })
      .where(eq(amap.id, ctx.amapId!));
    await writeAuditLog(tx, ctx, {
      entityType: "amap",
      entityId: ctx.amapId!,
      action: "update_banner_image",
      before: { group, url: previousUrl },
      after: { group, url },
    });
  } catch (error) {
    // Pas d'orphelin dans le stockage si l'enregistrement échoue.
    await store.delete(key).catch(() => undefined);
    throw error;
  }
  return { status: "saved", url, previousUrl };
}

/**
 * Retire l'image du bandeau d'une famille : le bandeau reprend le logo. Journalisé ; l'image est
 * supprimée du stockage après la transaction.
 */
export async function removeBannerImage(
  tx: Transaction,
  ctx: AmapContext,
  input: { group: unknown },
): Promise<{ status: "removed"; previousUrl: string | null } | { status: "invalid" }> {
  await requireRole(tx, ctx, ["admin"]);
  if (!isBannerGroup(input.group)) return { status: "invalid" };
  const group: BannerGroup = input.group;
  const before = await loadAmap(tx, ctx);
  // Retire le visuel de la famille, image ou icône (fiche #198).
  const { [group]: previous, ...rest } = before.bannerImages;
  const previousUrl = storedImageUrl(previous);
  await tx.update(amap).set({ bannerImages: rest }).where(eq(amap.id, ctx.amapId!));
  await writeAuditLog(tx, ctx, {
    entityType: "amap",
    entityId: ctx.amapId!,
    action: "remove_banner_image",
    before: { group, url: previousUrl },
    after: { group, url: null },
  });
  return { status: "removed", previousUrl };
}

/** Dessin des icônes enregistrées, par famille (aperçu des réglages, bandeaux des pages). */
export async function bannerIconsOf(
  images: BannerImages,
): Promise<Partial<Record<BannerGroup, IconSvg>>> {
  const result: Partial<Record<BannerGroup, IconSvg>> = {};
  for (const group of BANNER_GROUPS) {
    const visual = readBannerVisual(images[group]);
    if (visual?.kind === "icon") {
      const svg = await iconSvg(visual.icon);
      if (svg) result[group] = svg;
    }
  }
  return result;
}

/** Recherche d'icônes pour le sélecteur des bandeaux (fiche #198), réservée aux admins. */
export async function searchBannerIcons(
  tx: Transaction,
  ctx: AmapContext,
  query: unknown,
): Promise<IconSvg[]> {
  await requireRole(tx, ctx, ["admin"]);
  const text = typeof query === "string" ? query.slice(0, 60) : "";
  return searchIcons(text);
}

export type SaveBannerIconResult =
  { status: "saved"; previousUrl: string | null } | { status: "invalid" | "unknown_icon" };

/**
 * Choisit une icône pour le bandeau d'une famille d'écrans (fiche #198, ADR 0062) : seul son
 * identifiant est enregistré ; elle remplace l'image déposée, à supprimer du stockage ensuite.
 * L'icône doit exister dans le jeu Material Symbols. Journalisé.
 */
export async function saveBannerIcon(
  tx: Transaction,
  ctx: AmapContext,
  input: { group: unknown; icon: unknown },
): Promise<SaveBannerIconResult> {
  await requireRole(tx, ctx, ["admin"]);
  if (!isBannerGroup(input.group)) return { status: "invalid" };
  const group: BannerGroup = input.group;
  if (typeof input.icon !== "string" || !(await iconSvg(input.icon))) {
    return { status: "unknown_icon" };
  }
  const icon = input.icon;
  const before = await loadAmap(tx, ctx);
  const previous = before.bannerImages[group];
  await tx
    .update(amap)
    .set({ bannerImages: { ...before.bannerImages, [group]: { icon } } })
    .where(eq(amap.id, ctx.amapId!));
  await writeAuditLog(tx, ctx, {
    entityType: "amap",
    entityId: ctx.amapId!,
    action: "update_banner_icon",
    before: { group, visual: previous ?? null },
    after: { group, visual: { icon } },
  });
  return { status: "saved", previousUrl: storedImageUrl(previous) };
}

export type SaveDefaultProducerPhotoResult =
  | {
      status: "saved";
      url: string;
      /** Visuel remplacé, à supprimer du stockage une fois la transaction validée. */
      previousUrl: string | null;
    }
  | { status: UploadProblem | "no_file" | "unavailable" };

/**
 * Enregistre le visuel par défaut des producteurs (fiche #182) : l'image des cartes de l'accueil
 * pour un producteur sans photo. Mêmes contrôles que le logo, ré-encodée comme une photo de
 * producteur (1 200 points au plus), pour garder les proportions des autres visuels. Journalisé.
 */
export async function saveDefaultProducerPhoto(
  tx: Transaction,
  ctx: AmapContext,
  input: { file: Blob | null },
  store: FileStore | null,
): Promise<SaveDefaultProducerPhotoResult> {
  await requireRole(tx, ctx, ["admin"]);
  if (!store) return { status: "unavailable" };
  if (!input.file || input.file.size === 0) return { status: "no_file" };
  if (input.file.size > MAX_UPLOAD_BYTES) return { status: "too_large" };
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const problem = checkUpload({ size: bytes.length, head: bytes.subarray(0, 16) });
  if (problem) return { status: problem };
  let image;
  try {
    image = await reencodeImage(bytes, "producer_photo");
  } catch {
    return { status: "not_image" };
  }
  const before = await loadAmap(tx, ctx);
  const key = `${IMAGE_USAGES.producer_photo.folder}/${uuidv7()}.webp`;
  await store.put(key, image.body, image.contentType);
  const url = store.publicUrl(key);
  try {
    await tx.update(amap).set({ defaultProducerPhotoUrl: url }).where(eq(amap.id, ctx.amapId!));
    await writeAuditLog(tx, ctx, {
      entityType: "amap",
      entityId: ctx.amapId!,
      action: "update_default_producer_photo",
      before: { url: before.defaultProducerPhotoUrl },
      after: { url },
    });
  } catch (error) {
    // Pas d'orphelin dans le stockage si l'enregistrement échoue.
    await store.delete(key).catch(() => undefined);
    throw error;
  }
  return { status: "saved", url, previousUrl: before.defaultProducerPhotoUrl };
}

/**
 * Retire le visuel par défaut des producteurs : les cartes reprennent le panier de Pomme.
 * Journalisé ; l'image est supprimée du stockage après la transaction.
 */
export async function removeDefaultProducerPhoto(
  tx: Transaction,
  ctx: AmapContext,
): Promise<{ status: "removed"; previousUrl: string | null }> {
  await requireRole(tx, ctx, ["admin"]);
  const before = await loadAmap(tx, ctx);
  await tx.update(amap).set({ defaultProducerPhotoUrl: null }).where(eq(amap.id, ctx.amapId!));
  await writeAuditLog(tx, ctx, {
    entityType: "amap",
    entityId: ctx.amapId!,
    action: "remove_default_producer_photo",
    before: { url: before.defaultProducerPhotoUrl },
    after: { url: null },
  });
  return { status: "removed", previousUrl: before.defaultProducerPhotoUrl };
}
