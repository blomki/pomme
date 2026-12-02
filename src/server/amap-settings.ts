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
import { isBannerGroup, type BannerGroup, type BannerImages } from "@/domain/banner-images";
import { checkUpload, IMAGE_USAGES, MAX_UPLOAD_BYTES, type UploadProblem } from "@/domain/images";
import {
  parseSocialLinks,
  SOCIAL_NETWORKS,
  type SocialLinksProblem,
  type SocialNetwork,
} from "@/domain/social-links";
import { HEADING_FONTS, resolveThemeConfig, type HeadingFont } from "@/ui/theme/key-colors";

import { writeAuditLog } from "./audit";
import { requireRole } from "./auth/require-role";
import { reencodeImage } from "./files/images";
import type { FileStore } from "./files/storage";

// Réglages de l'AMAP (story A4, ADR 0032), réservés à ses administrateurs (requireRole, et la
// Row Level Security ne laisse modifier que l'AMAP courante). Chaque modification est
// journalisée, avec l'avant et l'après. L'adresse (slug) ne se change pas ici.

export type AmapSettingsView = {
  name: string;
  slug: string;
  logoUrl: string | null;
  /** Images des bandeaux, par famille d'écrans (story S14). */
  bannerImages: BannerImages;
  colors: { primary: string; secondary: string; tertiary: string };
  headingFont: HeadingFont;
  contactEmail: string;
  /** Réseaux sociaux (story H6) : une adresse par réseau, vide s'il n'y en a pas. */
  socialLinks: Record<SocialNetwork, string>;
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
    colors: {
      primary: theme.keyColors.primary,
      secondary: theme.keyColors.secondary,
      tertiary: theme.keyColors.tertiary,
    },
    headingFont: theme.headingFont,
    contactEmail: row.contactEmail ?? "",
    socialLinks: {
      facebook: row.socialLinks.facebook ?? "",
      instagram: row.socialLinks.instagram ?? "",
      youtube: row.socialLinks.youtube ?? "",
    },
  };
}

export type SaveSocialLinksResult =
  { status: "saved" } | { status: "invalid"; problems: SocialLinksProblem[] };

/**
 * Enregistre les réseaux sociaux de l'AMAP (story H6) : trois adresses facultatives, chacune en
 * https et sur le domaine de son réseau (domain/social-links). Toutes sont envoyées ensemble ;
 * une adresse vide retire l'icône. Journalisé, avec l'avant et l'après.
 */
export async function saveSocialLinks(
  tx: Transaction,
  ctx: AmapContext,
  input: unknown,
): Promise<SaveSocialLinksResult> {
  await requireRole(tx, ctx, ["admin"]);
  const parsed = z
    .object(Object.fromEntries(SOCIAL_NETWORKS.map((n) => [n, z.string().default("")])))
    .safeParse(input);
  if (!parsed.success) return { status: "invalid", problems: [] };
  const result = parseSocialLinks(parsed.data);
  if ("problems" in result) return { status: "invalid", problems: result.problems };
  const before = await loadAmap(tx, ctx);
  await tx.update(amap).set({ socialLinks: result.links }).where(eq(amap.id, ctx.amapId!));
  await writeAuditLog(tx, ctx, {
    entityType: "amap",
    entityId: ctx.amapId!,
    action: "update_social_links",
    before: before.socialLinks,
    after: result.links,
  });
  return { status: "saved" };
}

const schema = z.object({
  name: z.string(),
  primary: z.string().trim(),
  secondary: z.string().trim(),
  tertiary: z.string().trim(),
  headingFont: z.enum(HEADING_FONTS),
  contactEmail: z.union([z.literal(""), z.email()]),
});

export type SaveSettingsProblem =
  AmapSettingsProblem | { field: "contactEmail" | "headingFont"; problem: "invalid" };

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
  const problems = checkAmapSettings({
    name: data.name,
    colors: { primary: data.primary, secondary: data.secondary, tertiary: data.tertiary },
  });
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
    .set({ name: data.name.trim(), theme, contactEmail })
    .where(eq(amap.id, ctx.amapId!));
  await writeAuditLog(tx, ctx, {
    entityType: "amap",
    entityId: ctx.amapId!,
    action: "update_settings",
    before: { name: before.name, theme: before.theme, contactEmail: before.contactEmail },
    after: { name: data.name.trim(), theme, contactEmail },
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
  const previousUrl = before.bannerImages[group] ?? null;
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
  const { [group]: previousUrl = null, ...rest } = before.bannerImages;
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
