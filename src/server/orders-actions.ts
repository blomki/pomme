"use server";

import { runAmapAction } from "./amap-action";
import {
  planOrderConfirmation,
  setNothingThisMonth,
  setOrderQuantities,
  setOrderQuantity,
  type DeclineResult,
  type OrderRefusal,
  type SetQuantityResult,
} from "./orders";

// Actions des écrans « Commande du mois » de la famille (story D3). Chacune : contexte de
// l'AMAP de l'adresse, puis fonction de orders.ts, qui retrouve le foyer du compte connecté et
// refait tous les contrôles.

type Forbidden = { status: "forbidden" };
const orderPath = (amap: string) => `/${amap}/famille/commande`;

/** Quantité d'un produit pour une distribution, enregistrée dès la saisie. */
export async function setOrderQuantityAction(
  amap: string,
  input: { catalogItemId: string; distributionId: string; quantity: number },
): Promise<SetQuantityResult | Forbidden> {
  const outcome = await runAmapAction(amap, orderPath(amap), (tx, ctx) =>
    setOrderQuantity(tx, ctx, input),
  );
  // Pas de revalidatePath : la saisie est fréquente, et les pages de commande se relisent à
  // chaque visite (pages dynamiques). L'écran met lui-même ses totaux à jour.
  return "status" in outcome ? outcome : outcome.result;
}

/** « Même quantité chaque semaine » : toutes les cases d'un produit en une requête. */
export async function setOrderQuantitiesAction(
  amap: string,
  lines: Array<{ catalogItemId: string; distributionId: string; quantity: number }>,
): Promise<SetQuantityResult[] | { status: "invalid" } | Forbidden> {
  const outcome = await runAmapAction(amap, orderPath(amap), (tx, ctx) =>
    setOrderQuantities(tx, ctx, { lines }),
  );
  return "status" in outcome ? outcome : outcome.result;
}

/** « Rien ce mois-ci » chez un producteur, ou son annulation. */
export async function setNothingThisMonthAction(
  amap: string,
  input: { catalogId: string; nothing: boolean },
): Promise<DeclineResult | Forbidden> {
  const outcome = await runAmapAction(amap, orderPath(amap), (tx, ctx) =>
    setNothingThisMonth(tx, ctx, input),
  );
  return "status" in outcome ? outcome : outcome.result;
}

export type ConfirmResult =
  { status: "confirmed" } | { status: "empty" } | OrderRefusal | Forbidden;

/**
 * « Valider ma commande » : vérifie qu'il y a au moins une quantité. Aucun statut enregistré, et
 * plus d'email : le récapitulatif part à la clôture des commandes (fiche #166, ADR 0053), quand
 * les montants sont définitifs.
 */
export async function confirmOrderAction(amap: string): Promise<ConfirmResult> {
  const outcome = await runAmapAction(amap, orderPath(amap), (tx, ctx) =>
    planOrderConfirmation(tx, ctx),
  );
  if ("status" in outcome) return outcome;
  const plan = outcome.result;
  if (plan.status !== "ready") return plan;
  return { status: "confirmed" };
}
