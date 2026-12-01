"use server";

import { revalidatePath } from "next/cache";

import { runAmapAction } from "./amap-action";
import {
  generateDistributions,
  saveDistributionSettings,
  setDistributionOpen,
  updateDistribution,
  type GenerateResult,
  type SaveSettingsResult,
  type SetOpenResult,
  type UpdateDistributionResult,
} from "./distributions";

// Actions de l'écran « Distributions » (story D1). Chacune : contexte de l'AMAP de
// l'adresse, puis fonction de distributions.ts (qui vérifie le rôle admin).

type Forbidden = { status: "forbidden" };
const planningPath = (slug: string) => `/${slug}/admin/distributions`;
// L'éditeur des permanences liste les distributions ouvertes : il est relu aussi.
const dutiesPath = (slug: string) => `/${slug}/admin/permanences`;

/** « Modifier les réglages » de la distribution habituelle. */
export async function saveDistributionSettingsAction(
  amap: string,
  input: Record<string, unknown>,
): Promise<SaveSettingsResult | Forbidden> {
  const outcome = await runAmapAction(amap, planningPath(amap), (tx, ctx) =>
    saveDistributionSettings(tx, ctx, input),
  );
  if ("status" in outcome) return outcome;
  revalidatePath(planningPath(amap));
  revalidatePath(dutiesPath(amap), "layout");
  return outcome.result;
}

/** « Créer les distributions » d'un mois. */
export async function generateDistributionsAction(
  amap: string,
  month: string,
): Promise<GenerateResult | Forbidden> {
  const outcome = await runAmapAction(amap, planningPath(amap), (tx, ctx) =>
    generateDistributions(tx, ctx, { month }),
  );
  if ("status" in outcome) return outcome;
  revalidatePath(planningPath(amap));
  revalidatePath(dutiesPath(amap), "layout");
  return outcome.result;
}

/** Ferme (avec motif) ou rouvre une distribution. */
export async function setDistributionOpenAction(
  amap: string,
  input: { distributionId: string; open: boolean; reason?: string },
): Promise<SetOpenResult | Forbidden> {
  const outcome = await runAmapAction(amap, planningPath(amap), (tx, ctx) =>
    setDistributionOpen(tx, ctx, input),
  );
  if ("status" in outcome) return outcome;
  revalidatePath(planningPath(amap));
  revalidatePath(dutiesPath(amap), "layout");
  return outcome.result;
}

/** « Modifier » une distribution : nouvelle date (même mois) et horaires (fiche #159). */
export async function updateDistributionAction(
  amap: string,
  input: { distributionId: string; date: string; startTime: string; endTime: string },
): Promise<UpdateDistributionResult | Forbidden> {
  const outcome = await runAmapAction(amap, planningPath(amap), (tx, ctx) =>
    updateDistribution(tx, ctx, input),
  );
  if ("status" in outcome) return outcome;
  revalidatePath(`/${amap}/admin`, "layout");
  return outcome.result;
}
