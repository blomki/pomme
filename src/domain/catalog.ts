/**
 * Catalogue du mois (story C2) : fiches produit communes au producteur, prix et disponibilités
 * propres à chaque AMAP et à chaque mois. Les montants sont toujours des centimes entiers.
 */

/**
 * Prix saisi en euros (« 4,00 », « 4.5 », « 4 », « 12,50 € ») converti en centimes. Renvoie null
 * si la saisie n'est pas un prix valable : vide, négatif ou nul, plus de deux décimales, ou
 * au-delà de 10 000 €.
 *
 * @example parsePriceCents("4,00") // 400
 * @example parsePriceCents("7.5") // 750
 */
export function parsePriceCents(input: string): number | null {
  const text = input.replace(/\s|€/g, "").replace(",", ".");
  const [whole = "", decimals = "", ...rest] = text.split(".");
  if (rest.length > 0 || !/^\d{1,5}$/.test(whole) || !/^\d{0,2}$/.test(decimals)) return null;
  if (text.endsWith(".")) return null;
  // Calcul sur les chiffres, jamais en nombre à virgule : 0,1 + 0,2 n'existe pas ici.
  const cents = Number(whole) * 100 + Number(decimals.padEnd(2, "0"));
  return cents > 0 && cents <= 1_000_000 ? cents : null;
}

/** Prix en centimes affiché en euros, à la française : formatEuros(750) → « 7,50 € ». */
export function formatEuros(cents: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

/** Prix en centimes pour un champ de saisie : priceInput(750) → « 7,50 ». */
export function priceInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

/**
 * Nom de produit tel qu'il est enregistré (conditionnement compris : « Œufs, boîte de 6 ») :
 * espaces en trop retirés.
 */
export function normalizeProductName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Deux noms désignent le même produit, sans tenir compte des majuscules ni des espaces. */
export function sameProductName(a: string, b: string): boolean {
  return (
    normalizeProductName(a).toLocaleLowerCase("fr") ===
    normalizeProductName(b).toLocaleLowerCase("fr")
  );
}

export type DraftLine = { name: string; removed: boolean };

// --- Produits d'un producteur dans une AMAP (fiche #190, ADR 0059) ----------------------------

/** Premier jour d'un mois « 2026-12 » : « 2026-12-01 ». */
const firstDay = (month: string) => `${month}-01`;

/**
 * État d'un produit dans le catalogue d'un mois modifiable : archivé (liste « Produits
 * archivés »), retiré (« Produits retirés ») ou proposé.
 * - L'archivage vaut pour l'AMAP, quel que soit le mois.
 * - Le catalogue enregistré de ce mois fait foi (ce qu'on y a retiré, ou remis).
 * - Sinon, un retrait « à partir de » ce mois ou d'un mois antérieur s'applique.
 */
export function productMonthState(
  month: string,
  item: { removedAt: Date | null } | null,
  amapProduct: { removedFrom: string | null; archivedAt: Date | null } | null,
): { removed: boolean; archived: boolean } {
  if (amapProduct?.archivedAt) return { removed: true, archived: true };
  if (item) return { removed: item.removedAt !== null, archived: false };
  const from = amapProduct?.removedFrom ?? null;
  return { removed: from !== null && from <= firstDay(month), archived: false };
}

/**
 * Nouveau « retiré à partir de » après l'enregistrement du mois `month` : un retrait vaut pour
 * ce mois et les suivants (un retrait plus ancien reste) ; un produit remis en ligne n'en a
 * plus (les catalogues déjà enregistrés des mois d'avant gardent, eux, leur retrait).
 */
export function nextRemovedFrom(
  current: string | null,
  month: string,
  removed: boolean,
): string | null {
  if (!removed) return null;
  return current !== null && current <= firstDay(month) ? current : firstDay(month);
}

/**
 * Prix proposé pour un produit ce mois-ci : celui du catalogue du mois s'il y est, sinon le prix
 * de départ de l'AMAP (dernier prix, ou celui du fichier d'import). null : pas encore de prix,
 * le produit est affiché mais non proposé aux familles.
 */
export function startingPrice(
  item: { priceCents: number } | null,
  amapProduct: { priceCents: number | null } | null,
): number | null {
  return item?.priceCents ?? amapProduct?.priceCents ?? null;
}

/**
 * Noms en double parmi les produits proposés (non retirés) d'un brouillon : un catalogue ne
 * propose pas deux fois le même produit.
 */
export function duplicateNames(lines: readonly DraftLine[]): string[] {
  const seen = new Map<string, string>();
  const duplicates = new Set<string>();
  for (const line of lines) {
    if (line.removed) continue;
    const key = normalizeProductName(line.name).toLocaleLowerCase("fr");
    if (seen.has(key)) duplicates.add(seen.get(key)!);
    else seen.set(key, normalizeProductName(line.name));
  }
  return [...duplicates];
}

// --- Publication et lecture seule (story C3) -------------------------------------------------

/**
 * Le catalogue d'un mois n'est plus modifiable : mois passé (« Les catalogues passés sont en
 * lecture seule »), ou commandes de ce mois clôturées. Une réouverture des commandes le rend de
 * nouveau modifiable.
 *
 * @param currentMonth mois en cours, à Paris (« 2026-11 »)
 */
export function isCatalogReadOnly(params: {
  month: string;
  currentMonth: string;
  ordersClosed: boolean;
}): boolean {
  return params.month < params.currentMonth || params.ordersClosed;
}

export type PublishProblem = { kind: "empty" } | { kind: "no_week"; names: string[] };

/**
 * Ce qui empêche de publier un catalogue : aucun produit proposé, ou un produit proposé
 * disponible à aucune semaine (il faut cocher ses semaines, ou le retirer). Un produit sans prix n'est pas proposé : il
 * ne compte pas. Null : publiable.
 */
export function publishProblem(
  lines: ReadonlyArray<{
    name: string;
    removed: boolean;
    available: readonly string[];
    /** null : produit sans prix, affiché mais non proposé ; il ne bloque pas (fiche #190). */
    priceCents?: number | null;
  }>,
): PublishProblem | null {
  const offered = lines.filter((l) => !l.removed && l.priceCents !== null);
  if (offered.length === 0) return { kind: "empty" };
  const withoutWeek = offered.filter((l) => l.available.length === 0).map((l) => l.name);
  return withoutWeek.length > 0 ? { kind: "no_week", names: withoutWeek } : null;
}

/** Délai avant l'ouverture des commandes au-delà duquel un catalogue non publié bloque. */
export const PUBLISH_DEADLINE_DAYS = 3;

/**
 * Jour à partir duquel un catalogue non publié devient une tâche « Bloquant » : trois jours
 * avant l'ouverture des commandes (jours au format « AAAA-MM-JJ », sans fuseau).
 *
 * @example publishDeadline("2026-11-15") // "2026-11-12"
 */
export function publishDeadline(opensOn: string): string {
  const date = new Date(`${opensOn}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - PUBLISH_DEADLINE_DAYS);
  return date.toISOString().slice(0, 10);
}

/**
 * Semaines (rangs à partir de 0, dans l'ordre des dates du mois) où un produit est disponible
 * (fiche #163). La semaine 1 est la première distribution du mois, fermée ou non.
 *
 * @example availableWeeks(["d2"], [{ id: "d1" }, { id: "d2" }]) // [1]
 */
export function availableWeeks(
  available: readonly string[],
  distributions: readonly { id: string }[],
): number[] {
  return distributions.flatMap((d, index) => (available.includes(d.id) ? [index] : []));
}

/**
 * Reprise des disponibilités par numéro de semaine (fiche #163) : les distributions de ce mois
 * au même rang que les semaines cochées le mois précédent. Une distribution fermée n'est jamais
 * cochée ; une semaine sans équivalent le mois précédent (5ᵉ distribution) reste décochée.
 *
 * @example availabilityForWeeks([0], [{ id: "j7", isOpen: true }, { id: "j14", isOpen: true }]) // ["j7"]
 */
export function availabilityForWeeks(
  weeks: readonly number[],
  distributions: readonly { id: string; isOpen: boolean }[],
): string[] {
  return distributions.flatMap((d, index) => (d.isOpen && weeks.includes(index) ? [d.id] : []));
}
