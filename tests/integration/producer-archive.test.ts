import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { withAmapContext, type AmapContext } from "@/db/context";
import {
  amapProducer,
  amapRole,
  auditLog,
  catalog,
  catalogItem,
  cheque,
  distribution,
  household,
  order,
  orderLine,
  orderPeriod,
  producer,
  product,
  referentAssignment,
} from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import { periodInstants } from "@/domain/order-periods";
import { ForbiddenError } from "@/server/auth/errors";
import { getEmailComposer } from "@/server/group-emails";
import { getPublicHome } from "@/server/pages";
import {
  archiveProducer,
  listAmapProducers,
  listArchivedProducers,
  listMyProducers,
  restoreProducer,
} from "@/server/producers";

import { startDatabase, type TestDatabase } from "./helpers/database";
import { fixtures } from "./helpers/fixtures";

// Archiver un producteur (fiche #189) : distribution du 10 décembre à venir le 5, passée le 11.
const BEFORE = new Date("2026-12-05T10:00:00Z");
const AFTER = new Date("2026-12-11T10:00:00Z");

describe("Archiver un producteur (#189)", () => {
  let db: TestDatabase;
  let amapA: { id: string };
  let admin: { id: string };
  let referent: { id: string };
  let amapien: { id: string };
  let farm: { producerId: string; amapProducerId: string };
  let chequeId: string;

  const as = (userId: string): AmapContext => ({
    amapId: amapA.id,
    userId,
    secondFactorVerified: true,
  });
  const run = <T>(userId: string, fn: Parameters<typeof withAmapContext<T>>[2]) =>
    withAmapContext(db.app, as(userId), fn);
  const archive = (userId: string, now = AFTER, id = farm.amapProducerId) =>
    run(userId, (tx, ctx) => archiveProducer(tx, ctx, { amapProducerId: id }, now));

  beforeAll(async () => {
    db = await startDatabase();
    const f = fixtures(db.owner);
    amapA = await f.createAmap("amap-a");
    admin = await f.createUser({ firstName: "Alix" });
    referent = await f.createUser({ firstName: "Robin" });
    amapien = await f.createUser({ firstName: "Sam" });
    await f.grantRole(amapA.id, admin.id, "admin");
    await f.grantRole(amapA.id, referent.id, "referent");

    farm = { producerId: uuidv7(), amapProducerId: uuidv7() };
    await db.owner.insert(producer).values({ id: farm.producerId, name: "Ferme des Saules" });
    await db.owner
      .insert(amapProducer)
      .values({ id: farm.amapProducerId, amapId: amapA.id, producerId: farm.producerId });
    await db.owner.insert(referentAssignment).values({
      amapId: amapA.id,
      amapProducerId: farm.amapProducerId,
      userId: referent.id,
    });

    // Une commande pour le 10 décembre et son chèque, reçu mais pas encore remis.
    const [periodId, dec10, catalogId, productId, itemId, householdId, orderId] = [
      uuidv7(),
      uuidv7(),
      uuidv7(),
      uuidv7(),
      uuidv7(),
      uuidv7(),
      uuidv7(),
    ];
    await db.owner.insert(orderPeriod).values({
      id: periodId,
      amapId: amapA.id,
      month: "2026-12-01",
      ...periodInstants("2026-11-10", "2026-11-25"),
      status: "closed",
      closedAt: new Date("2026-11-25T23:00:00Z"),
    });
    await db.owner.insert(distribution).values({
      id: dec10,
      amapId: amapA.id,
      date: "2026-12-10",
      startTime: "18:00",
      endTime: "19:30",
    });
    await db.owner
      .insert(product)
      .values({ id: productId, producerId: farm.producerId, name: "Œufs" });
    await db.owner.insert(catalog).values({
      id: catalogId,
      amapId: amapA.id,
      producerId: farm.producerId,
      month: "2026-12-01",
      status: "published",
    });
    await db.owner
      .insert(catalogItem)
      .values({ id: itemId, amapId: amapA.id, catalogId, productId, priceCents: 300 });
    await db.owner
      .insert(household)
      .values({ id: householdId, amapId: amapA.id, name: "Foyer Martin" });
    await db.owner.insert(order).values({ id: orderId, amapId: amapA.id, householdId, catalogId });
    await db.owner.insert(orderLine).values({
      amapId: amapA.id,
      orderId,
      catalogItemId: itemId,
      distributionId: dec10,
      quantity: 2,
      unitPriceCents: 300,
    });
    chequeId = uuidv7();
    await db.owner.insert(cheque).values({
      id: chequeId,
      amapId: amapA.id,
      householdId,
      producerId: farm.producerId,
      orderPeriodId: periodId,
      grossCents: 600,
      expectedCents: 600,
      status: "received",
      receivedCents: 600,
    });
  }, 120_000);

  afterAll(async () => {
    await db?.stop();
  });

  it("un référent ou un amapien ne peut pas archiver (accès refusé)", async () => {
    await expect(archive(referent.id)).rejects.toThrow(ForbiddenError);
    await expect(archive(amapien.id)).rejects.toThrow(ForbiddenError);
    await expect(
      run(referent.id, (tx, ctx) =>
        restoreProducer(tx, ctx, { amapProducerId: farm.amapProducerId }),
      ),
    ).rejects.toThrow(ForbiddenError);
    await expect(run(referent.id, (tx, ctx) => listArchivedProducers(tx, ctx))).rejects.toThrow(
      ForbiddenError,
    );
  });

  it("refusé tant qu'il reste des commandes à distribuer ou des chèques à remettre", async () => {
    expect(await archive(admin.id, BEFORE)).toEqual({
      status: "blocked",
      blockers: [
        { kind: "pending_orders", count: 1 },
        { kind: "unsettled_cheques", count: 1 },
      ],
    });
    // Distribution passée : reste le chèque.
    expect(await archive(admin.id, AFTER)).toEqual({
      status: "blocked",
      blockers: [{ kind: "unsettled_cheques", count: 1 }],
    });
    const [row] = await db.owner
      .select({ archivedAt: amapProducer.archivedAt })
      .from(amapProducer)
      .where(eq(amapProducer.id, farm.amapProducerId));
    expect(row?.archivedAt).toBeNull();
  });

  it("un admin archive : le producteur disparaît de l'AMAP, ses référents lui sont retirés", async () => {
    await db.owner.update(cheque).set({ status: "handed_over" }).where(eq(cheque.id, chequeId));
    expect(await archive(admin.id)).toEqual({ status: "archived", name: "Ferme des Saules" });

    const producers = await run(admin.id, (tx, ctx) => listAmapProducers(tx, ctx));
    expect(producers.map((p) => p.id)).not.toContain(farm.amapProducerId);
    // … mais dans la liste des producteurs archivés, d'où on peut le rétablir.
    const archived = await run(admin.id, (tx, ctx) => listArchivedProducers(tx, ctx));
    expect(archived).toEqual([
      {
        id: farm.amapProducerId,
        name: "Ferme des Saules",
        category: "",
        archivedAt: AFTER.toISOString(),
      },
    ]);
    const home = await run(admin.id, (tx) => getPublicHome(tx, amapA.id));
    expect(home.producers.map((p) => p.name)).not.toContain("Ferme des Saules");
    const composer = await run(admin.id, (tx, ctx) =>
      getEmailComposer(tx, ctx, { name: "AMAP A", slug: "amap-a", logoUrl: null }, AFTER),
    );
    expect(composer.producers.map((p) => p.name)).not.toContain("Ferme des Saules");

    // Robin ne suivait que ce producteur : plus d'affectation, plus de rôle référent.
    const assignments = await db.owner
      .select()
      .from(referentAssignment)
      .where(eq(referentAssignment.amapProducerId, farm.amapProducerId));
    expect(assignments).toHaveLength(0);
    const roles = await db.owner
      .select()
      .from(amapRole)
      .where(and(eq(amapRole.userId, referent.id), eq(amapRole.role, "referent")));
    expect(roles).toHaveLength(0);

    // La fiche commune et l'historique restent.
    const [common] = await db.owner
      .select({ archivedAt: producer.archivedAt })
      .from(producer)
      .where(eq(producer.id, farm.producerId));
    expect(common?.archivedAt).toBeNull();
    expect(await db.owner.select().from(orderLine)).toHaveLength(1);

    const [entry] = await db.owner
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityId, farm.amapProducerId), eq(auditLog.action, "archive")));
    expect(entry).toMatchObject({
      actorUserId: admin.id,
      entityType: "amap_producer",
      before: { name: "Ferme des Saules", referents: [referent.id] },
      after: { revokedRoles: [referent.id] },
    });
  });

  it("un producteur déjà archivé ou inconnu : introuvable", async () => {
    expect(await archive(admin.id)).toEqual({ status: "not_found" });
    expect(await archive(admin.id, AFTER, uuidv7())).toEqual({ status: "not_found" });
    expect(await archive(admin.id, AFTER, "pas-un-uuid")).toEqual({ status: "invalid" });
  });

  it("« Annuler » le rétablit, avec ses référents et leur rôle", async () => {
    expect(
      await run(admin.id, (tx, ctx) =>
        restoreProducer(tx, ctx, { amapProducerId: farm.amapProducerId }),
      ),
    ).toEqual({ status: "restored" });
    const producers = await run(admin.id, (tx, ctx) => listAmapProducers(tx, ctx));
    expect(producers.find((p) => p.id === farm.amapProducerId)?.referents).toEqual([
      expect.objectContaining({ userId: referent.id }),
    ]);
    const mine = await run(referent.id, (tx, ctx) => listMyProducers(tx, ctx));
    expect(mine.map((p) => p.id)).toEqual([farm.amapProducerId]);
    expect(await run(admin.id, (tx, ctx) => listArchivedProducers(tx, ctx))).toEqual([]);
    // Déjà rétabli : rien à faire.
    expect(
      await run(admin.id, (tx, ctx) =>
        restoreProducer(tx, ctx, { amapProducerId: farm.amapProducerId }),
      ),
    ).toEqual({ status: "not_found" });
  });
});
