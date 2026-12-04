/**
 * Archiver un producteur de l'AMAP (fiche #189, ADR 0058).
 *
 * Archivé, il disparaît de toute l'AMAP (liste, site public, commandes, catalogues, emails,
 * espaces référent et producteur) ; son historique reste. Deux choses l'en empêchent, parce
 * qu'une fois archivé plus aucun écran ne les montrerait :
 * - des **commandes à distribuer** : des produits commandés pour aujourd'hui ou plus tard ;
 * - des **chèques pas encore remis** au producteur (attendus ou reçus) : l'argent des familles
 *   doit d'abord lui parvenir, ou l'écart être réglé.
 * Un catalogue publié sans commande ne bloque pas : il disparaît avec le producteur.
 */

export type ArchiveBlocker =
  { kind: "pending_orders"; count: number } | { kind: "unsettled_cheques"; count: number };

/** Ce qui empêche l'archivage ; liste vide : on peut archiver. */
export function archiveBlockers(facts: {
  /** Lignes de commande (quantité > 0) des distributions d'aujourd'hui ou à venir. */
  pendingOrderLines: number;
  /** Chèques non archivés, pas encore remis au producteur. */
  unsettledCheques: number;
}): ArchiveBlocker[] {
  return [
    ...(facts.pendingOrderLines > 0
      ? [{ kind: "pending_orders" as const, count: facts.pendingOrderLines }]
      : []),
    ...(facts.unsettledCheques > 0
      ? [{ kind: "unsettled_cheques" as const, count: facts.unsettledCheques }]
      : []),
  ];
}

/**
 * Référents qui perdent leur rôle quand on leur retire les producteurs `removed` : ceux qui
 * n'en suivent plus aucun (fiche #138 : on est référent tant qu'on suit un producteur).
 */
export function orphanedReferents(
  removed: readonly string[],
  stillFollowing: ReadonlySet<string>,
): string[] {
  return [...new Set(removed)].filter((userId) => !stillFollowing.has(userId)).sort();
}

/** Ce que l'archivage a retiré, gardé au journal pour pouvoir l'annuler. */
export type ArchiveRecord = { referents: string[]; revokedRoles: string[] };

/** Relit l'entrée du journal d'un archivage ; valeurs inattendues ignorées. */
export function readArchiveRecord(before: unknown, after: unknown): ArchiveRecord {
  const ids = (value: unknown, key: string): string[] => {
    if (typeof value !== "object" || value === null) return [];
    const list = (value as Record<string, unknown>)[key];
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === "string") : [];
  };
  return { referents: ids(before, "referents"), revokedRoles: ids(after, "revokedRoles") };
}
