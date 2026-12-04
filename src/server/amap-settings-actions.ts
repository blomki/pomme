"use server";

import { revalidatePath } from "next/cache";

import {
  removeAmapLogo,
  removeBannerImage,
  removeDefaultProducerPhoto,
  saveAmapLogo,
  saveBannerIcon,
  saveBannerImage,
  saveDefaultProducerPhoto,
  searchBannerIcons,
  type SaveDefaultProducerPhotoResult,
  type SaveBannerImageResult,
  saveAmapParameters,
  saveAmapSettings,
  type SaveLogoResult,
  type SaveParametersResult,
  type SaveSettingsResult,
} from "./amap-settings";
import { runAmapAction } from "./amap-action";
import { getFileStore } from "./files/storage";
import type { IconSvg } from "./icons";
import { deleteStoredImage } from "./producer-photos";

// Actions des réglages de l'AMAP (story A4). Chacune : contexte de l'AMAP de l'adresse, puis
// amap-settings.ts, qui vérifie le rôle admin. Le thème change toute l'AMAP : on relit tout.

type Forbidden = { status: "forbidden" };
const settingsPath = (amap: string) => `/${amap}/admin/reglages`;

/** Enregistre le nom, le thème et l'email de contact. */
export async function saveAmapSettingsAction(
  amap: string,
  input: Record<string, unknown>,
): Promise<SaveSettingsResult | Forbidden> {
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    saveAmapSettings(tx, ctx, input),
  );
  if ("status" in outcome) return outcome;
  if (outcome.result.status === "saved") revalidatePath(`/${amap}`, "layout");
  return outcome.result;
}

/**
 * Enregistre quelques paramètres de l'AMAP, depuis la page de leur thème (ADR 0051). Après la
 * deuxième vérification, retour à l'accueil de l'espace admin : une adresse de retour venue du
 * navigateur ne doit pas décider d'une redirection.
 */
export async function saveAmapParametersAction(
  amap: string,
  input: Record<string, unknown>,
): Promise<SaveParametersResult | Forbidden> {
  const outcome = await runAmapAction(amap, `/${amap}/admin`, (tx, ctx) =>
    saveAmapParameters(tx, ctx, input),
  );
  if ("status" in outcome) return outcome;
  // Les paramètres servent à plusieurs écrans (tâches, planning, adhésions) : on relit l'espace.
  if (outcome.result.status === "saved") revalidatePath(`/${amap}/admin`, "layout");
  return outcome.result;
}

/** Réponse au format de l'envoi d'image (ImageUpload) : l'adresse et le texte alternatif. */
export type LogoActionResult =
  | { status: "saved"; photoUrl: string; photoAlt: string }
  | Exclude<SaveLogoResult, { status: "saved" }>
  | Forbidden;

/** Envoie un nouveau logo (champ « photo » du formulaire d'image). */
export async function saveAmapLogoAction(amap: string, form: FormData): Promise<LogoActionResult> {
  const file = form.get("photo");
  const store = getFileStore();
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    saveAmapLogo(tx, ctx, { file: file instanceof Blob ? file : null }, store),
  );
  if ("status" in outcome) return outcome;
  const result = outcome.result;
  if (result.status !== "saved") return result;
  // Transaction validée : l'ancien logo peut quitter le stockage.
  await deleteStoredImage(store, result.previousUrl);
  revalidatePath(`/${amap}`, "layout");
  return { status: "saved", photoUrl: result.logoUrl, photoAlt: "" };
}

/** Retire le logo. */
export async function removeAmapLogoAction(
  amap: string,
): Promise<{ status: "removed" } | Forbidden> {
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    removeAmapLogo(tx, ctx),
  );
  if ("status" in outcome) return outcome;
  await deleteStoredImage(getFileStore(), outcome.result.previousUrl);
  revalidatePath(`/${amap}`, "layout");
  return { status: "removed" };
}

export type BannerImageActionResult =
  | { status: "saved"; photoUrl: string; photoAlt: string }
  | { status: Exclude<SaveBannerImageResult["status"], "saved" | "invalid"> }
  | Forbidden;

/** Envoie l'image du bandeau d'une famille d'écrans (story S14, champ « photo »). */
export async function saveBannerImageAction(
  amap: string,
  group: string,
  form: FormData,
): Promise<BannerImageActionResult> {
  const file = form.get("photo");
  const store = getFileStore();
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    saveBannerImage(tx, ctx, { group, file: file instanceof Blob ? file : null }, store),
  );
  if ("status" in outcome) return outcome;
  const result = outcome.result;
  // Famille inconnue : l'écran ne propose que des familles valables.
  if (result.status === "invalid") return { status: "forbidden" };
  if (result.status !== "saved") return { status: result.status };
  // Transaction validée : l'ancienne image peut quitter le stockage.
  await deleteStoredImage(store, result.previousUrl);
  revalidatePath(`/${amap}`, "layout");
  return { status: "saved", photoUrl: result.url, photoAlt: "" };
}

/** Retire l'image du bandeau d'une famille : le bandeau reprend le logo. */
export async function removeBannerImageAction(
  amap: string,
  group: string,
): Promise<{ status: "removed" } | Forbidden> {
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    removeBannerImage(tx, ctx, { group }),
  );
  if ("status" in outcome) return outcome;
  // Famille inconnue : rien n'a changé ; l'écran ne propose que des familles valables.
  if (outcome.result.status !== "removed") return { status: "forbidden" };
  await deleteStoredImage(getFileStore(), outcome.result.previousUrl);
  revalidatePath(`/${amap}`, "layout");
  return { status: "removed" };
}

/** Recherche d'icônes du sélecteur des bandeaux (fiche #198). */
export async function searchBannerIconsAction(
  amap: string,
  query: string,
): Promise<IconSvg[] | Forbidden> {
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    searchBannerIcons(tx, ctx, query),
  );
  return "status" in outcome ? outcome : outcome.result;
}

/** Choisit l'icône du bandeau d'une famille : elle remplace l'image déposée. */
export async function saveBannerIconAction(
  amap: string,
  group: string,
  icon: string,
): Promise<{ status: "saved" | "unknown_icon" } | Forbidden> {
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    saveBannerIcon(tx, ctx, { group, icon }),
  );
  if ("status" in outcome) return outcome;
  const result = outcome.result;
  if (result.status === "invalid") return { status: "forbidden" };
  if (result.status !== "saved") return { status: result.status };
  // Transaction validée : l'image remplacée peut quitter le stockage.
  await deleteStoredImage(getFileStore(), result.previousUrl);
  revalidatePath(`/${amap}`, "layout");
  return { status: "saved" };
}

export type DefaultProducerPhotoActionResult =
  | { status: "saved"; photoUrl: string; photoAlt: string }
  | { status: Exclude<SaveDefaultProducerPhotoResult["status"], "saved"> }
  | Forbidden;

/** Envoie le visuel par défaut des producteurs (fiche #182, champ « photo »). */
export async function saveDefaultProducerPhotoAction(
  amap: string,
  form: FormData,
): Promise<DefaultProducerPhotoActionResult> {
  const file = form.get("photo");
  const store = getFileStore();
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    saveDefaultProducerPhoto(tx, ctx, { file: file instanceof Blob ? file : null }, store),
  );
  if ("status" in outcome) return outcome;
  const result = outcome.result;
  if (result.status !== "saved") return { status: result.status };
  // Transaction validée : l'ancien visuel peut quitter le stockage.
  await deleteStoredImage(store, result.previousUrl);
  revalidatePath(`/${amap}`, "layout");
  return { status: "saved", photoUrl: result.url, photoAlt: "" };
}

/** Retire le visuel par défaut des producteurs : retour au panier de Pomme. */
export async function removeDefaultProducerPhotoAction(
  amap: string,
): Promise<{ status: "removed" } | Forbidden> {
  const outcome = await runAmapAction(amap, settingsPath(amap), (tx, ctx) =>
    removeDefaultProducerPhoto(tx, ctx),
  );
  if ("status" in outcome) return outcome;
  await deleteStoredImage(getFileStore(), outcome.result.previousUrl);
  revalidatePath(`/${amap}`, "layout");
  return { status: "removed" };
}
