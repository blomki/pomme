/**
 * Onglets de la fiche d'un foyer (espace admin, ADR 0051). Chaque onglet a son adresse
 * (?onglet=…), en français comme les autres adresses de l'application.
 *
 * Tous les onglets n'ont pas de sens pour tous les foyers :
 * - un foyer archivé n'a plus de commande du mois à corriger ;
 * - un foyer anonymisé n'a plus rien à montrer que ses membres anonymes : ni adhésions, ni
 *   commande, ni données personnelles à exporter.
 */
export const HOUSEHOLD_TABS = ["members", "membership", "order", "privacy"] as const;
export type HouseholdTab = (typeof HOUSEHOLD_TABS)[number];

/** Valeur de ?onglet= pour chaque onglet. */
export const HOUSEHOLD_TAB_SLUGS: Record<HouseholdTab, string> = {
  members: "membres",
  membership: "adhesion",
  order: "commande",
  privacy: "donnees",
};

/** Onglets proposés pour un foyer, dans l'ordre d'affichage. */
export function householdTabs(state: { archived: boolean; anonymized: boolean }): HouseholdTab[] {
  if (state.anonymized) return ["members"];
  if (state.archived) return ["members", "membership", "privacy"];
  return [...HOUSEHOLD_TABS];
}

/**
 * Onglet demandé par l'adresse, s'il est proposé pour ce foyer ; sinon « Membres ».
 *
 * @example householdTabFromSlug("commande", ["members", "membership", "privacy"]) // "members"
 */
export function householdTabFromSlug(
  slug: string | undefined,
  available: readonly HouseholdTab[],
): HouseholdTab {
  const tab = HOUSEHOLD_TABS.find((t) => HOUSEHOLD_TAB_SLUGS[t] === slug);
  return tab && available.includes(tab) ? tab : "members";
}
