import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";

import type { Transaction } from "@/db/client";
import type { AmapContext } from "@/db/context";
import {
  amapProduct,
  amapProducer,
  catalog,
  catalogItem,
  catalogItemAvailability,
  distribution,
  orderPeriod,
  producer,
  producerUser,
  product,
  referentAssignment,
} from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import {
  availableWeeks,
  duplicateNames,
  isCatalogReadOnly,
  nextRemovedFrom,
  normalizeProductName,
  parsePriceCents,
  publishDeadline,
  productMonthState,
  publishProblem,
  sameProductName,
  startingPrice,
  type PublishProblem,
} from "@/domain/catalog";
import { producerHomeTask, type ProducerHomeTask } from "@/domain/producers";
import { addMonths, parseMonth } from "@/domain/distributions";
import { effectiveStatus, parisDay, periodDays } from "@/domain/order-periods";

import { ForbiddenError, UnauthenticatedError } from "./auth/errors";
import { writeAuditLog } from "./audit";

// Catalogue du mois d'un producteur dans l'AMAP courante (story C2). Le modifient : son référent
// dans l'AMAP, ou le producteur lui-même (son compte). Ni l'admin ni les familles. La Row Level
// Security impose la même règle dans la base (politiques catalog_*).

type Editor = { amapProducerId: string; producerId: string; producerName: string };

/**
 * Vérifie que l'utilisateur connecté peut modifier le catalogue de ce producteur de l'AMAP
 * courante, et renvoie le producteur. Équivalent de requireRole pour le catalogue : un
 * producteur n'a pas de rôle dans l'AMAP, seulement un compte lié à son producteur.
 *
 * @throws UnauthenticatedError si personne n'est connecté
 * @throws ForbiddenError si l'utilisateur n'est ni son référent ni le producteur
 */
export async function requireCatalogEditor(
  tx: Transaction,
  ctx: AmapContext,
  amapProducerId: string,
): Promise<Editor> {
  if (!ctx.userId) throw new UnauthenticatedError();
  if (!ctx.amapId || !z.uuid().safeParse(amapProducerId).success) throw new ForbiddenError();
  const [target] = await tx
    .select({ producerId: amapProducer.producerId, producerName: producer.name })
    .from(amapProducer)
    .innerJoin(producer, eq(producer.id, amapProducer.producerId))
    .where(eq(amapProducer.id, amapProducerId));
  if (!target) throw new ForbiddenError();

  const [asReferent] = await tx
    .select({ id: referentAssignment.id })
    .from(referentAssignment)
    .where(
      and(
        eq(referentAssignment.amapProducerId, amapProducerId),
        eq(referentAssignment.userId, ctx.userId),
      ),
    );
  const [asProducer] = asReferent
    ? [asReferent]
    : await tx
        .select({ id: producerUser.id })
        .from(producerUser)
        .where(
          and(eq(producerUser.producerId, target.producerId), eq(producerUser.userId, ctx.userId)),
        );
  if (!asProducer) throw new ForbiddenError();
  return { amapProducerId, ...target };
}

export type CatalogDistribution = { id: string; date: string; isOpen: boolean };

export type CatalogLine = {
  /** null : produit pas encore enregistré dans le catalogue de ce mois. */
  itemId: string | null;
  productId: string;
  name: string;
  /** null : pas encore de prix dans cette AMAP ; affiché, mais non proposé (fiche #190). */
  priceCents: number | null;
  /** Distributions où le produit est disponible. */
  available: string[];
  /** Retiré (de ce mois et des suivants), ou archivé. */
  removed: boolean;
  /** Archivé dans l'AMAP : liste repliée « Produits archivés » (fiche #190). */
  archived: boolean;
};

export type CatalogDraft = {
  producerName: string;
  month: string;
  /** null tant que le catalogue de ce mois n'a jamais été enregistré. */
  status: "draft" | "published" | null;
  /** Mois passé ou commandes clôturées : consultation seulement (story C3). */
  readOnly: boolean;
  /**
   * Disponibilités du mois précédent, à reprendre par numéro de semaine (fiche #163) : pour
   * chaque fiche produit, les rangs des semaines cochées. null si le mois précédent n'a pas de
   * catalogue, ou si ce mois est en lecture seule.
   */
  previous: { month: string; weeks: Record<string, number[]> } | null;
  distributions: CatalogDistribution[];
  lines: CatalogLine[];
};

/**
 * Le catalogue de ce mois est-il en lecture seule ? Mois passé, ou commandes du mois
 * clôturées (calculé avec l'heure : domain/order-periods.ts, effectiveStatus).
 */
async function isReadOnly(tx: Transaction, month: string, now: Date): Promise<boolean> {
  const [period] = await tx
    .select({
      status: orderPeriod.status,
      opensAt: orderPeriod.opensAt,
      closesAt: orderPeriod.closesAt,
    })
    .from(orderPeriod)
    .where(eq(orderPeriod.month, `${month}-01`));
  return isCatalogReadOnly({
    month,
    currentMonth: parisDay(now).slice(0, 7),
    ordersClosed: period ? effectiveStatus(period, now) === "closed" : false,
  });
}

/** Catalogue d'un producteur pour un mois, s'il existe. */
async function findCatalog(tx: Transaction, producerId: string, month: string) {
  const [found] = await tx
    .select({ id: catalog.id, status: catalog.status })
    .from(catalog)
    .where(and(eq(catalog.producerId, producerId), eq(catalog.month, `${month}-01`)));
  return found;
}

/** Produits proposés (non retirés) d'un catalogue, dans leur ordre. */
async function offeredItems(tx: Transaction, catalogId: string) {
  return tx
    .select({
      id: catalogItem.id,
      productId: catalogItem.productId,
      priceCents: catalogItem.priceCents,
      position: catalogItem.position,
    })
    .from(catalogItem)
    .where(and(eq(catalogItem.catalogId, catalogId), isNull(catalogItem.removedAt)))
    .orderBy(asc(catalogItem.position));
}

/** Distributions d'un mois de l'AMAP courante, par date. */
async function distributionsOf(tx: Transaction, month: string): Promise<CatalogDistribution[]> {
  return tx
    .select({ id: distribution.id, date: distribution.date, isOpen: distribution.isOpen })
    .from(distribution)
    .where(
      and(
        gte(distribution.date, `${month}-01`),
        lt(distribution.date, `${addMonths(month, 1)}-01`),
      ),
    )
    .orderBy(asc(distribution.date));
}

/** Disponibilités du catalogue du mois précédent, par fiche produit et rang de semaine. */
async function previousWeeks(
  tx: Transaction,
  producerId: string,
  month: string,
): Promise<CatalogDraft["previous"]> {
  const previousMonth = addMonths(month, -1);
  const before = await findCatalog(tx, producerId, previousMonth);
  if (!before) return null;
  const items = await offeredItems(tx, before.id);
  if (items.length === 0) return null;
  const distributions = await distributionsOf(tx, previousMonth);
  const availability = await tx
    .select({
      itemId: catalogItemAvailability.catalogItemId,
      distributionId: catalogItemAvailability.distributionId,
    })
    .from(catalogItemAvailability)
    .where(
      inArray(
        catalogItemAvailability.catalogItemId,
        items.map((i) => i.id),
      ),
    );
  return {
    month: previousMonth,
    weeks: Object.fromEntries(
      items.map((item) => [
        item.productId,
        availableWeeks(
          availability.filter((a) => a.itemId === item.id).map((a) => a.distributionId),
          distributions,
        ),
      ]),
    ),
  };
}

/** Disponibilités (distributions cochées) de lignes de catalogue. */
async function availabilityOf(tx: Transaction, itemIds: string[]) {
  return itemIds.length
    ? tx
        .select({
          itemId: catalogItemAvailability.catalogItemId,
          distributionId: catalogItemAvailability.distributionId,
        })
        .from(catalogItemAvailability)
        .where(inArray(catalogItemAvailability.catalogItemId, itemIds))
    : [];
}

type AmapProductState = {
  productId: string;
  priceCents: number | null;
  removedFrom: string | null;
  archivedAt: Date | null;
};

/**
 * État de ces produits dans l'AMAP courante (amap_product). À défaut (produit mis au catalogue
 * avant la fiche #190, ou par le jeu de données), on le déduit de son dernier catalogue d'avant
 * `month` : son prix, et retiré à partir de ce mois-là s'il y était retiré.
 */
async function amapProductStates(
  tx: Transaction,
  productIds: string[],
  month: string,
): Promise<AmapProductState[]> {
  if (productIds.length === 0) return [];
  const stored = await tx
    .select({
      productId: amapProduct.productId,
      priceCents: amapProduct.priceCents,
      removedFrom: amapProduct.removedFrom,
      archivedAt: amapProduct.archivedAt,
    })
    .from(amapProduct)
    .where(inArray(amapProduct.productId, productIds));
  const missing = productIds.filter((id) => !stored.some((s) => s.productId === id));
  if (missing.length === 0) return stored;
  const latest = await tx
    .selectDistinctOn([catalogItem.productId], {
      productId: catalogItem.productId,
      priceCents: catalogItem.priceCents,
      removedAt: catalogItem.removedAt,
      month: catalog.month,
    })
    .from(catalogItem)
    .innerJoin(catalog, eq(catalog.id, catalogItem.catalogId))
    .where(and(inArray(catalogItem.productId, missing), lt(catalog.month, `${month}-01`)))
    .orderBy(catalogItem.productId, desc(catalog.month));
  return [
    ...stored,
    ...latest.map((l) => ({
      productId: l.productId,
      priceCents: l.priceCents,
      removedFrom: l.removedAt ? l.month : null,
      archivedAt: null,
    })),
  ];
}

/**
 * Lignes d'un mois modifiable (fiche #190, ADR 0059) : **tous** les produits du producteur
 * (créés, importés, ou venus d'une autre AMAP), et pas seulement ceux du catalogue. Pour chacun,
 * l'état du catalogue de ce mois s'il est enregistré, sinon celui de l'AMAP (retiré à partir
 * d'un mois, archivé) ; le prix du mois, sinon le prix de départ de l'AMAP. Ordre : ceux du
 * catalogue dans leur ordre, puis les autres par nom.
 */
async function editableLines(
  tx: Transaction,
  producerId: string,
  month: string,
  catalogId: string | null,
): Promise<CatalogLine[]> {
  const items = catalogId
    ? await tx
        .select({
          id: catalogItem.id,
          productId: catalogItem.productId,
          priceCents: catalogItem.priceCents,
          position: catalogItem.position,
          removedAt: catalogItem.removedAt,
        })
        .from(catalogItem)
        .where(eq(catalogItem.catalogId, catalogId))
    : [];
  const products = await tx
    .select({ id: product.id, name: product.name, archivedAt: product.archivedAt })
    .from(product)
    .where(eq(product.producerId, producerId));
  // Un produit que le producteur ne fait plus du tout (fiche commune archivée) n'apparaît que
  // s'il est déjà dans ce catalogue.
  const shown = products.filter((p) => !p.archivedAt || items.some((i) => i.productId === p.id));
  const states = await amapProductStates(
    tx,
    shown.map((p) => p.id),
    month,
  );
  const availability = await availabilityOf(
    tx,
    items.map((i) => i.id),
  );
  return shown
    .map((p) => {
      const item = items.find((i) => i.productId === p.id) ?? null;
      const state = states.find((s) => s.productId === p.id) ?? null;
      return {
        position: item ? item.position : Number.MAX_SAFE_INTEGER,
        line: {
          itemId: item?.id ?? null,
          productId: p.id,
          name: p.name,
          priceCents: startingPrice(item, state),
          available: item
            ? availability.filter((a) => a.itemId === item.id).map((a) => a.distributionId)
            : [],
          ...productMonthState(month, item, state),
        },
      };
    })
    .sort((a, b) => a.position - b.position || a.line.name.localeCompare(b.line.name, "fr"))
    .map(({ line }) => line);
}

/** Un produit du producteur dans l'AMAP, pour sa fiche (fiche #191). */
export type ProducerProduct = {
  productId: string;
  name: string;
  /** Dernier prix dans l'AMAP ; null : pas encore de prix. */
  priceCents: number | null;
  removed: boolean;
  archived: boolean;
};

/**
 * Tous les produits du producteur dans l'AMAP (fiche #191), avec les règles de l'éditeur du
 * catalogue (fiche #190) appliquées au mois en cours : prix du mois, sinon dernier prix connu ;
 * retirés et archivés signalés. Par nom. Pour qui édite son catalogue (référent, producteur).
 */
export async function listProducerProducts(
  tx: Transaction,
  ctx: AmapContext,
  amapProducerId: string,
  now = new Date(),
): Promise<ProducerProduct[]> {
  const editor = await requireCatalogEditor(tx, ctx, amapProducerId);
  const month = parisDay(now).slice(0, 7);
  const found = await findCatalog(tx, editor.producerId, month);
  const lines = await editableLines(tx, editor.producerId, month, found?.id ?? null);
  return lines
    .map(({ productId, name, priceCents, removed, archived }) => ({
      productId,
      name,
      priceCents,
      removed,
      archived,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

/** Catalogue d'un producteur pour un mois (« 2026-12 »), tel que l'éditeur le voit. */
export async function getCatalogDraft(
  tx: Transaction,
  ctx: AmapContext,
  input: { amapProducerId: string; month: string },
  now = new Date(),
): Promise<CatalogDraft | null> {
  const editor = await requireCatalogEditor(tx, ctx, input.amapProducerId);
  const month = parseMonth(input.month);
  if (!month) return null;

  const distributions = await distributionsOf(tx, month);
  const readOnly = await isReadOnly(tx, month, now);
  const found = await findCatalog(tx, editor.producerId, month);
  const previous = readOnly ? null : await previousWeeks(tx, editor.producerId, month);
  const base = {
    producerName: editor.producerName,
    month,
    status: found?.status ?? null,
    readOnly,
    previous,
    distributions,
  };
  if (!readOnly) {
    return { ...base, lines: await editableLines(tx, editor.producerId, month, found?.id ?? null) };
  }
  // Mois passé ou commandes clôturées : le catalogue tel qu'il a été (un mois sans catalogue
  // reste vide, rien n'y a été proposé).
  if (!found) return { ...base, lines: [] };
  const items = await tx
    .select({
      itemId: catalogItem.id,
      productId: product.id,
      name: product.name,
      priceCents: catalogItem.priceCents,
      removedAt: catalogItem.removedAt,
    })
    .from(catalogItem)
    .innerJoin(product, eq(product.id, catalogItem.productId))
    .where(eq(catalogItem.catalogId, found.id))
    .orderBy(asc(catalogItem.position), asc(product.name));
  const availability = await availabilityOf(
    tx,
    items.map((i) => i.itemId),
  );
  return {
    ...base,
    lines: items.map(({ removedAt, ...item }) => ({
      ...item,
      available: availability.filter((a) => a.itemId === item.itemId).map((a) => a.distributionId),
      removed: removedAt !== null,
      archived: false,
    })),
  };
}

const lineSchema = z.object({
  itemId: z.uuid().nullish(),
  /** Fiche produit déjà connue (ligne affichée d'office, fiche #190). */
  productId: z.uuid().nullish(),
  name: z.string().transform(normalizeProductName).pipe(z.string().min(1).max(120)),
  /** Vide : pas encore de prix (produit affiché, non proposé). */
  price: z.string().max(20),
  available: z.array(z.uuid()).max(6).default([]),
  removed: z.boolean().default(false),
  archived: z.boolean().default(false),
});

export const saveDraftSchema = z.object({
  amapProducerId: z.uuid(),
  month: z.string(),
  lines: z.array(lineSchema).max(300),
});

export type LineError = { line: number; field: "name" | "price" | "available" };

export type SaveDraftResult =
  | { status: "saved" }
  | { status: "invalid"; errors: LineError[] }
  | { status: "duplicate"; names: string[] }
  | { status: "read_only" };

/**
 * Enregistre le brouillon du catalogue d'un mois : produits (fiche commune au producteur),
 * prix en centimes, disponibilités par distribution, produits retirés ou archivés.
 *
 * - Un nouveau produit dont le nom correspond à un produit existant du producteur (dans une
 *   autre AMAP, par exemple) le réutilise : la fiche reste unique.
 * - Renommer un produit renomme la fiche commune, donc pour toutes les AMAP du producteur.
 * - Un produit sans prix (fiche #190) est gardé pour l'AMAP mais n'entre pas au catalogue : les
 *   familles ne le voient pas. Il ne peut donc pas avoir de semaine cochée, et un produit déjà
 *   au catalogue de ce mois garde un prix.
 * - Retrait, archivage, remise en ligne et prix valent pour ce mois **et les suivants** : les
 *   catalogues déjà enregistrés des mois suivants suivent ; les mois d'avant ne changent pas,
 *   ni les commandes déjà passées (chaque ligne de commande garde son prix).
 * - Seules les distributions ouvertes du mois peuvent être cochées.
 * - Les changements de prix sont inscrits au journal.
 * - Refusé si le catalogue est en lecture seule (mois passé, commandes clôturées). Un catalogue
 *   publié reste modifiable, et publié (décision du 2026-11-16).
 */
export async function saveCatalogDraft(
  tx: Transaction,
  ctx: AmapContext,
  input: unknown,
  now = new Date(),
): Promise<SaveDraftResult> {
  const raw = z.object({ amapProducerId: z.string() }).safeParse(input);
  const editor = await requireCatalogEditor(tx, ctx, raw.success ? raw.data.amapProducerId : "");
  const parsed = saveDraftSchema.safeParse(input);
  const month = parsed.success ? parseMonth(parsed.data.month) : null;
  if (!parsed.success || !month) {
    const errors: LineError[] = parsed.success
      ? []
      : parsed.error.issues
          .filter((i) => i.path[0] === "lines")
          .map((i) => ({ line: Number(i.path[1]), field: i.path[2] as LineError["field"] }));
    return { status: "invalid", errors };
  }
  if (await isReadOnly(tx, month, now)) return { status: "read_only" };

  const openIds = new Set(
    (await distributionsOf(tx, month)).filter((d) => d.isOpen).map((d) => d.id),
  );
  const errors: LineError[] = [];
  const lines = parsed.data.lines.map((line, index) => {
    const blank = line.price.trim() === "";
    const priceCents = blank ? null : parsePriceCents(line.price);
    if (!blank && priceCents === null) errors.push({ line: index, field: "price" });
    // Sans prix, pas de semaine : le produit n'est pas proposé.
    else if (blank && line.available.length > 0 && !line.removed) {
      errors.push({ line: index, field: "price" });
    }
    if (line.available.some((id) => !openIds.has(id))) {
      errors.push({ line: index, field: "available" });
    }
    // Archivé : forcément retiré.
    return { ...line, removed: line.removed || line.archived, priceCents };
  });
  if (errors.length > 0) return { status: "invalid", errors };
  const duplicates = duplicateNames(lines);
  if (duplicates.length > 0) return { status: "duplicate", names: duplicates };

  // Le catalogue du mois : créé au premier enregistrement.
  const [existing] = await tx
    .select({ id: catalog.id })
    .from(catalog)
    .where(and(eq(catalog.producerId, editor.producerId), eq(catalog.month, `${month}-01`)));
  const catalogId = existing?.id ?? uuidv7();
  if (!existing) {
    await tx.insert(catalog).values({
      id: catalogId,
      amapId: ctx.amapId!,
      producerId: editor.producerId,
      month: `${month}-01`,
      createdBy: ctx.userId,
    });
  }

  const products = await tx
    .select({ id: product.id, name: product.name })
    .from(product)
    .where(eq(product.producerId, editor.producerId));
  const items = await tx
    .select({
      id: catalogItem.id,
      productId: catalogItem.productId,
      priceCents: catalogItem.priceCents,
      removedAt: catalogItem.removedAt,
    })
    .from(catalogItem)
    .where(eq(catalogItem.catalogId, catalogId));
  const states = await amapProductStates(
    tx,
    products.map((p) => p.id),
    month,
  );

  // Un produit déjà au catalogue de ce mois garde un prix (ses commandes en dépendent).
  for (const [index, line] of lines.entries()) {
    const item = line.itemId ? items.find((i) => i.id === line.itemId) : undefined;
    if (line.priceCents === null && item) errors.push({ line: index, field: "price" });
  }
  if (errors.length > 0) return { status: "invalid", errors };

  const priceChanges: Array<{ name: string; before: number | null; after: number }> = [];
  const counts = { removed: 0, archived: 0 };
  for (const [position, line] of lines.entries()) {
    let item = line.itemId ? items.find((i) => i.id === line.itemId) : undefined;
    let productId =
      item?.productId ??
      (products.some((p) => p.id === line.productId) ? line.productId : undefined);

    if (productId) {
      // Renommage : la fiche produit est commune à toutes les AMAP du producteur.
      const current = products.find((p) => p.id === productId);
      if (current && current.name !== line.name) {
        await tx.update(product).set({ name: line.name }).where(eq(product.id, productId));
        current.name = line.name;
      }
    } else {
      productId = products.find((p) => sameProductName(p.name, line.name))?.id;
      if (!productId) {
        productId = uuidv7();
        await tx.insert(product).values({
          id: productId,
          producerId: editor.producerId,
          name: line.name,
          createdBy: ctx.userId,
        });
        products.push({ id: productId, name: line.name });
      }
    }
    item ??= items.find((i) => i.productId === productId);
    const state = states.find((s) => s.productId === productId) ?? null;
    const before = productMonthState(month, item ?? null, state);
    const priceBefore = startingPrice(item ?? null, state);
    if (line.archived) counts.archived++;
    else if (line.removed) counts.removed++;

    // État propre à l'AMAP : prix de départ, retrait à partir de ce mois, archivage.
    const amapValues = {
      priceCents: line.priceCents ?? state?.priceCents ?? null,
      removedFrom: nextRemovedFrom(state?.removedFrom ?? null, month, line.removed),
      archivedAt: line.archived ? (state?.archivedAt ?? now) : null,
    };
    await tx
      .insert(amapProduct)
      .values({ amapId: ctx.amapId!, productId, createdBy: ctx.userId, ...amapValues })
      .onConflictDoUpdate({
        target: [amapProduct.amapId, amapProduct.productId],
        set: { ...amapValues, updatedAt: now },
      });

    // Ligne du catalogue de ce mois : seulement pour un produit qui a un prix.
    if (line.priceCents !== null) {
      const removedAt = line.removed ? (item?.removedAt ?? now) : null;
      const itemId = item?.id ?? uuidv7();
      if (item) {
        await tx
          .update(catalogItem)
          .set({ priceCents: line.priceCents, position, removedAt })
          .where(eq(catalogItem.id, item.id));
      } else {
        await tx.insert(catalogItem).values({
          id: itemId,
          amapId: ctx.amapId!,
          catalogId,
          productId,
          priceCents: line.priceCents,
          position,
          removedAt,
        });
        items.push({ id: itemId, productId, priceCents: line.priceCents, removedAt });
      }
      if (priceBefore !== line.priceCents) {
        priceChanges.push({ name: line.name, before: priceBefore, after: line.priceCents });
      }

      // Disponibilités : exactement les distributions cochées (aucune si le produit est retiré).
      const wanted = line.removed ? [] : [...new Set(line.available)];
      await tx
        .delete(catalogItemAvailability)
        .where(eq(catalogItemAvailability.catalogItemId, itemId));
      if (wanted.length > 0) {
        await tx.insert(catalogItemAvailability).values(
          wanted.map((distributionId) => ({
            amapId: ctx.amapId!,
            catalogItemId: itemId,
            distributionId,
          })),
        );
      }
    }

    // Les mois suivants déjà enregistrés suivent : retrait (ou archivage), remise en ligne
    // (sans semaine cochée), nouveau prix.
    const removedChanged = before.removed !== line.removed;
    const priceChanged = line.priceCents !== null && priceBefore !== line.priceCents;
    if (removedChanged || priceChanged) {
      await propagateToLaterMonths(tx, editor.producerId, month, productId, {
        removed: removedChanged ? line.removed : undefined,
        priceCents: priceChanged ? line.priceCents! : undefined,
        now,
      });
    }
  }

  await writeAuditLog(tx, ctx, {
    entityType: "catalog",
    entityId: catalogId,
    action: "save_draft",
    after: { month, lines: lines.length, priceChanges, ...counts },
  });
  return { status: "saved" };
}

/**
 * Reporte un retrait, une remise en ligne ou un prix sur les catalogues déjà enregistrés des
 * mois après `month`, pour ce produit (fiche #190). Retiré : plus aucune semaine cochée.
 */
async function propagateToLaterMonths(
  tx: Transaction,
  producerId: string,
  month: string,
  productId: string,
  change: { removed?: boolean; priceCents?: number; now: Date },
) {
  const later = await tx
    .select({ id: catalogItem.id, removedAt: catalogItem.removedAt })
    .from(catalogItem)
    .innerJoin(catalog, eq(catalog.id, catalogItem.catalogId))
    .where(
      and(
        eq(catalog.producerId, producerId),
        gt(catalog.month, `${month}-01`),
        eq(catalogItem.productId, productId),
      ),
    );
  if (later.length === 0) return;
  const ids = later.map((l) => l.id);
  if (change.priceCents !== undefined) {
    await tx
      .update(catalogItem)
      .set({ priceCents: change.priceCents })
      .where(inArray(catalogItem.id, ids));
  }
  if (change.removed === true) {
    await tx
      .update(catalogItem)
      .set({
        removedAt: sql`coalesce(${catalogItem.removedAt}, ${change.now.toISOString()}::timestamptz)`,
      })
      .where(inArray(catalogItem.id, ids));
    await tx
      .delete(catalogItemAvailability)
      .where(inArray(catalogItemAvailability.catalogItemId, ids));
  } else if (change.removed === false) {
    await tx.update(catalogItem).set({ removedAt: null }).where(inArray(catalogItem.id, ids));
  }
}

// --- Préparer et publier (story C3) -----------------------------------------------------------

const monthInput = z.object({ amapProducerId: z.string(), month: z.string() });

export type PublishResult =
  | { status: "published" }
  | { status: "problem"; problem: PublishProblem }
  | { status: "not_saved" }
  | { status: "read_only" };

/**
 * « Publier pour [mois] » : le catalogue enregistré devient visible des familles à l'ouverture
 * des commandes. Chaque produit proposé doit être disponible au moins une semaine.
 */
export async function publishCatalog(
  tx: Transaction,
  ctx: AmapContext,
  input: unknown,
  now = new Date(),
): Promise<PublishResult> {
  const raw = monthInput.safeParse(input);
  const editor = await requireCatalogEditor(tx, ctx, raw.success ? raw.data.amapProducerId : "");
  const month = raw.success ? parseMonth(raw.data.month) : null;
  if (!month) return { status: "not_saved" };
  if (await isReadOnly(tx, month, now)) return { status: "read_only" };
  const draft = await getCatalogDraft(
    tx,
    ctx,
    { amapProducerId: editor.amapProducerId, month },
    now,
  );
  const found = await findCatalog(tx, editor.producerId, month);
  if (!draft || !found) return { status: "not_saved" };
  const problem = publishProblem(draft.lines);
  if (problem) return { status: "problem", problem };
  if (found.status !== "published") {
    await tx
      .update(catalog)
      .set({ status: "published", publishedAt: now })
      .where(eq(catalog.id, found.id));
    await writeAuditLog(tx, ctx, {
      entityType: "catalog",
      entityId: found.id,
      action: "publish",
      after: { month, products: draft.lines.filter((l) => !l.removed).length },
    });
  }
  return { status: "published" };
}

// --- Tâche « Bloquant » -----------------------------------------------------------------------

export type UnpublishedCatalogTask = {
  kind: "catalog_not_published";
  amapProducerId: string;
  name: string;
  /** Mois commandé (« 2026-12 ») et jour d'ouverture des commandes. */
  month: string;
  opensOn: string;
};

/**
 * Catalogues pas encore publiés alors que les commandes ouvrent dans trois jours ou moins (ou
 * sont déjà ouvertes) : un par producteur actif de l'AMAP courante. Pour le tableau de bord
 * admin (l'appelant vérifie le rôle).
 */
export async function unpublishedCatalogTasks(
  tx: Transaction,
  now = new Date(),
): Promise<UnpublishedCatalogTask[]> {
  const today = parisDay(now);
  const periods = (await tx.select().from(orderPeriod).where(ne(orderPeriod.status, "closed")))
    .filter((p) => effectiveStatus(p, now) !== "closed")
    .filter((p) => today >= publishDeadline(periodDays(p).opensOn));
  if (periods.length === 0) return [];

  const producers = await tx
    .select({ id: amapProducer.id, producerId: amapProducer.producerId, name: producer.name })
    .from(amapProducer)
    .innerJoin(producer, eq(producer.id, amapProducer.producerId))
    .where(and(eq(amapProducer.active, true), isNull(amapProducer.archivedAt)));
  const published = await tx
    .select({ producerId: catalog.producerId, month: catalog.month })
    .from(catalog)
    .where(
      and(
        eq(catalog.status, "published"),
        inArray(
          catalog.month,
          periods.map((p) => p.month),
        ),
      ),
    );

  const tasks: UnpublishedCatalogTask[] = [];
  for (const period of periods.sort((a, b) => a.month.localeCompare(b.month))) {
    for (const p of producers.sort((a, b) => a.name.localeCompare(b.name, "fr"))) {
      if (published.some((c) => c.producerId === p.producerId && c.month === period.month)) {
        continue;
      }
      tasks.push({
        kind: "catalog_not_published",
        amapProducerId: p.id,
        name: p.name,
        month: period.month.slice(0, 7),
        opensOn: periodDays(period).opensOn,
      });
    }
  }
  return tasks;
}

/**
 * Tâche datée de l'accueil du producteur (story C4) : publier son catalogue avant l'ouverture
 * des commandes. Lue dans l'AMAP courante du producteur ; null s'il n'y a rien à faire.
 */
export async function getProducerHomeTask(
  tx: Transaction,
  ctx: AmapContext,
  amapProducerId: string,
  now = new Date(),
): Promise<ProducerHomeTask | null> {
  const editor = await requireCatalogEditor(tx, ctx, amapProducerId);
  const periods = await tx.select().from(orderPeriod);
  const published = await tx
    .select({ month: catalog.month })
    .from(catalog)
    .where(and(eq(catalog.producerId, editor.producerId), eq(catalog.status, "published")));
  return producerHomeTask({
    nextMonth: addMonths(parisDay(now).slice(0, 7), 1),
    periods: periods.map((p) => ({
      month: p.month.slice(0, 7),
      opensOn: periodDays(p).opensOn,
      status: effectiveStatus(p, now),
    })),
    publishedMonths: published.map((c) => c.month.slice(0, 7)),
  });
}
