import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { withAmapContext, type AmapContext } from "@/db/context";
import {
  amapProduct,
  amapProducer,
  catalog,
  catalogItem,
  catalogItemAvailability,
  distribution,
  producer,
  producerUser,
  product,
  referentAssignment,
} from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import { ForbiddenError } from "@/server/auth/errors";
import {
  getCatalogDraft,
  listProducerProducts,
  publishCatalog,
  saveCatalogDraft,
  type CatalogLine,
} from "@/server/catalogs";

import { startDatabase, type TestDatabase } from "./helpers/database";
import { fixtures } from "./helpers/fixtures";

// Tous les produits du producteur, retrait durable et archivage (fiche #190, ADR 0059).
// Le 5 décembre : novembre est passé (lecture seule), décembre, janvier et février modifiables.
const NOW = new Date("2026-12-05T10:00:00Z");

describe("Produits du catalogue dans l'AMAP (#190)", () => {
  let db: TestDatabase;
  let amapA: { id: string };
  let amapB: { id: string };
  let referent: { id: string };
  let otherReferent: { id: string };
  let admin: { id: string };
  let farmer: { id: string };
  let farm: { producerId: string; inA: string; inB: string };
  const products = { eggs: uuidv7(), jam: uuidv7(), honey: uuidv7() };
  const days: Record<string, string> = {};
  let novemberItem: string;

  const as = (userId: string, amapId: string): AmapContext => ({
    amapId,
    userId,
    secondFactorVerified: true,
  });
  const draft = (month: string, userId = referent.id, amapId = amapA.id, ap = farm.inA) =>
    withAmapContext(db.app, as(userId, amapId), (tx, ctx) =>
      getCatalogDraft(tx, ctx, { amapProducerId: ap, month }, NOW),
    );
  const save = (month: string, lines: unknown[], userId = referent.id) =>
    withAmapContext(db.app, as(userId, amapA.id), (tx, ctx) =>
      saveCatalogDraft(tx, ctx, { amapProducerId: farm.inA, month, lines }, NOW),
    );
  /** Les lignes d'un brouillon, renvoyées telles quelles, avec des changements. */
  const linesOf = (
    lines: CatalogLine[],
    change: (l: CatalogLine) => Partial<Record<string, unknown>> = () => ({}),
  ) =>
    lines.map((l) => ({
      itemId: l.itemId,
      productId: l.productId,
      name: l.name,
      price: l.priceCents === null ? "" : String(l.priceCents / 100),
      available: l.available,
      removed: l.removed,
      archived: l.archived,
      ...change(l),
    }));
  const line = (lines: CatalogLine[] | undefined, productId: string) =>
    lines?.find((l) => l.productId === productId);

  beforeAll(async () => {
    db = await startDatabase();
    const f = fixtures(db.owner);
    amapA = await f.createAmap("amap-a");
    amapB = await f.createAmap("amap-b");
    referent = await f.createUser();
    otherReferent = await f.createUser();
    admin = await f.createUser();
    farmer = await f.createUser();
    await f.grantRole(amapA.id, referent.id, "referent");
    await f.grantRole(amapA.id, otherReferent.id, "referent");
    await f.grantRole(amapA.id, admin.id, "admin");

    farm = { producerId: uuidv7(), inA: uuidv7(), inB: uuidv7() };
    await db.owner.insert(producer).values({ id: farm.producerId, name: "Ferme des Saules" });
    await db.owner.insert(amapProducer).values([
      { id: farm.inA, amapId: amapA.id, producerId: farm.producerId },
      { id: farm.inB, amapId: amapB.id, producerId: farm.producerId },
    ]);
    await db.owner
      .insert(referentAssignment)
      .values({ amapId: amapA.id, amapProducerId: farm.inA, userId: referent.id });
    await db.owner.insert(producerUser).values({ producerId: farm.producerId, userId: farmer.id });
    await db.owner.insert(product).values([
      { id: products.eggs, producerId: farm.producerId, name: "Œufs, boîte de 6" },
      { id: products.jam, producerId: farm.producerId, name: "Confiture, pot de 300 g" },
      { id: products.honey, producerId: farm.producerId, name: "Miel, pot de 500 g" },
    ]);
    for (const date of ["2026-11-12", "2026-12-10", "2027-01-14", "2027-02-11"]) {
      days[date] = uuidv7();
      await db.owner.insert(distribution).values({
        id: days[date],
        amapId: amapA.id,
        date,
        startTime: "18:00",
        endTime: "19:30",
      });
    }
    // Novembre (passé) : les œufs à 3 €, le miel à 8 €.
    const november = uuidv7();
    await db.owner.insert(catalog).values({
      id: november,
      amapId: amapA.id,
      producerId: farm.producerId,
      month: "2026-11-01",
      status: "published",
    });
    novemberItem = uuidv7();
    await db.owner.insert(catalogItem).values([
      {
        id: novemberItem,
        amapId: amapA.id,
        catalogId: november,
        productId: products.honey,
        priceCents: 800,
      },
      { amapId: amapA.id, catalogId: november, productId: products.eggs, priceCents: 300 },
    ]);
    // La confiture vient d'un import, avec son prix de départ.
    await db.owner
      .insert(amapProduct)
      .values({ amapId: amapA.id, productId: products.jam, priceCents: 450 });
  }, 120_000);

  afterAll(async () => {
    await db?.stop();
  });

  it("affiche tous les produits du producteur, au prix connu de l'AMAP", async () => {
    const lines = (await draft("2026-12"))!.lines;
    expect(lines.map((l) => [l.name, l.priceCents, l.itemId, l.removed])).toEqual([
      ["Confiture, pot de 300 g", 450, null, false],
      ["Miel, pot de 500 g", 800, null, false],
      ["Œufs, boîte de 6", 300, null, false],
    ]);
  });

  it("un produit sans prix est affiché, n'entre pas au catalogue et ne bloque pas la publication", async () => {
    const pear = uuidv7();
    await db.owner
      .insert(product)
      .values({ id: pear, producerId: farm.producerId, name: "Poires, 1 kg" });
    const lines = (await draft("2026-12"))!.lines;
    expect(line(lines, pear)).toMatchObject({ priceCents: null, itemId: null });
    // Sans prix, pas de semaine.
    expect(
      await save(
        "2026-12",
        linesOf(lines, (l) => (l.productId === pear ? { available: [days["2026-12-10"]] } : {})),
      ),
    ).toMatchObject({ status: "invalid", errors: [{ field: "price" }] });
    expect(
      await save(
        "2026-12",
        linesOf(lines, (l) => ({ available: l.productId === pear ? [] : [days["2026-12-10"]] })),
      ),
    ).toEqual({ status: "saved" });
    expect(
      await db.owner.select().from(catalogItem).where(eq(catalogItem.productId, pear)),
    ).toHaveLength(0);
    expect(
      await withAmapContext(db.app, as(referent.id, amapA.id), (tx, ctx) =>
        publishCatalog(tx, ctx, { amapProducerId: farm.inA, month: "2026-12" }, NOW),
      ),
    ).toEqual({ status: "published" });
    // Janvier enregistré aussi, pour voir les mois suivants suivre.
    const january = (await draft("2027-01"))!.lines;
    expect(
      await save(
        "2027-01",
        linesOf(january, (l) => ({ available: l.priceCents ? [days["2027-01-14"]] : [] })),
      ),
    ).toEqual({ status: "saved" });
  });

  it("retirer vaut pour ce mois et les suivants, pas pour les mois passés", async () => {
    const december = (await draft("2026-12"))!.lines;
    expect(
      await save(
        "2026-12",
        linesOf(december, (l) => (l.productId === products.honey ? { removed: true } : {})),
      ),
    ).toEqual({ status: "saved" });
    // Janvier, déjà enregistré, suit : retiré, sans semaine. Février, sans catalogue, aussi.
    expect(line((await draft("2027-01"))!.lines, products.honey)).toMatchObject({
      removed: true,
      available: [],
    });
    expect(line((await draft("2027-02"))!.lines, products.honey)).toMatchObject({ removed: true });
    // Novembre ne change pas.
    const [nov] = await db.owner.select().from(catalogItem).where(eq(catalogItem.id, novemberItem));
    expect(nov?.removedAt).toBeNull();
  });

  it("un nouveau prix vaut pour ce mois et les catalogues suivants", async () => {
    const december = (await draft("2026-12"))!.lines;
    expect(
      await save(
        "2026-12",
        linesOf(december, (l) => (l.productId === products.eggs ? { price: "3,40" } : {})),
      ),
    ).toEqual({ status: "saved" });
    expect(line((await draft("2027-01"))!.lines, products.eggs)?.priceCents).toBe(340);
    expect(line((await draft("2027-02"))!.lines, products.eggs)?.priceCents).toBe(340);
    // Novembre garde son prix.
    expect(line((await draft("2026-11"))!.lines, products.eggs)?.priceCents).toBe(300);
  });

  it("archiver puis remettre en ligne : le produit revient ce mois-ci et les suivants, sans semaine", async () => {
    let december = (await draft("2026-12"))!.lines;
    expect(
      await save(
        "2026-12",
        linesOf(december, (l) => (l.productId === products.honey ? { archived: true } : {})),
      ),
    ).toEqual({ status: "saved" });
    for (const month of ["2026-12", "2027-01", "2027-02"]) {
      expect(line((await draft(month))!.lines, products.honey)).toMatchObject({
        removed: true,
        archived: true,
      });
    }
    december = (await draft("2026-12"))!.lines;
    expect(
      await save(
        "2026-12",
        linesOf(december, (l) =>
          l.productId === products.honey ? { archived: false, removed: false, available: [] } : {},
        ),
      ),
    ).toEqual({ status: "saved" });
    for (const month of ["2026-12", "2027-01", "2027-02"]) {
      expect(line((await draft(month))!.lines, products.honey)).toMatchObject({
        removed: false,
        archived: false,
        available: [],
        priceCents: 800,
      });
    }
    const [state] = await db.owner
      .select()
      .from(amapProduct)
      .where(and(eq(amapProduct.amapId, amapA.id), eq(amapProduct.productId, products.honey)));
    expect(state).toMatchObject({ removedFrom: null, archivedAt: null });
  });

  it("l'AMAP B ne voit rien de l'état de l'AMAP A (isolation)", async () => {
    // Le miel retiré puis archivé dans A, les prix de A : rien de cela dans B.
    const inB = (await draft("2026-12", farmer.id, amapB.id, farm.inB))!.lines;
    for (const l of inB) {
      expect(l).toMatchObject({ priceCents: null, removed: false, archived: false, itemId: null });
    }
    const seen = await withAmapContext(db.app, as(farmer.id, amapB.id), (tx) =>
      tx.select().from(amapProduct),
    );
    expect(seen).toEqual([]);
  });

  it("refusé à un référent qui ne suit pas ce producteur et à l'admin, jusque dans la base", async () => {
    await expect(save("2026-12", [], otherReferent.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(save("2026-12", [], admin.id)).rejects.toBeInstanceOf(ForbiddenError);
    // Écriture directe : la politique de amap_product la refuse.
    await expect(
      withAmapContext(db.app, as(otherReferent.id, amapA.id), (tx) =>
        tx
          .update(amapProduct)
          .set({ priceCents: 1 })
          .where(eq(amapProduct.productId, products.jam))
          .returning({ id: amapProduct.id }),
      ),
    ).resolves.toEqual([]);
    await expect(
      withAmapContext(db.app, as(otherReferent.id, amapA.id), (tx) =>
        tx.insert(amapProduct).values({ amapId: amapA.id, productId: uuidv7(), priceCents: 1 }),
      ),
    ).rejects.toThrow();
    const availability = await db.owner.select().from(catalogItemAvailability);
    expect(availability.length).toBeGreaterThan(0);
  });

  it("fiche du référent (#191) : tous les produits dans l'AMAP, par nom, pour qui édite le catalogue", async () => {
    const list = await withAmapContext(db.app, as(referent.id, amapA.id), (tx, ctx) =>
      listProducerProducts(tx, ctx, farm.inA, NOW),
    );
    expect(list.map((p) => [p.name, p.priceCents, p.removed])).toEqual([
      ["Confiture, pot de 300 g", 450, false],
      ["Miel, pot de 500 g", 800, false],
      ["Œufs, boîte de 6", 340, false],
      ["Poires, 1 kg", null, false],
    ]);
    await expect(
      withAmapContext(db.app, as(otherReferent.id, amapA.id), (tx, ctx) =>
        listProducerProducts(tx, ctx, farm.inA, NOW),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      withAmapContext(db.app, as(admin.id, amapA.id), (tx, ctx) =>
        listProducerProducts(tx, ctx, farm.inA, NOW),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
