import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { withAmapContext, type AmapContext } from "@/db/context";
import {
  adminTask,
  amapProducer,
  auditLog,
  distribution,
  dutyPlan,
  dutySlot,
  household,
  householdMember,
  producer,
} from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import { ForbiddenError } from "@/server/auth/errors";
import { dutyPeople } from "@/server/duty-plans";
import { saveMemberRoles } from "@/server/member-roles";

import { startDatabase, type TestDatabase } from "./helpers/database";
import { fixtures } from "./helpers/fixtures";

// Dispense de permanences (fiche #194) : cochée d'office à l'attribution d'un rôle, réglable par
// l'admin, exclue des bénévoles ; tâche « À suivre » si des permanences restent à venir.
describe("Dispense de permanences (#194)", () => {
  let db: TestDatabase;
  let amapA: { id: string };
  let admin: { id: string };
  let alice: { id: string };
  let bob: { id: string };
  let farm: string;

  const as = (userId: string): AmapContext => ({
    amapId: amapA.id,
    userId,
    secondFactorVerified: true,
  });
  const run = <T>(fn: Parameters<typeof withAmapContext<T>>[2], userId = admin.id) =>
    withAmapContext(db.app, as(userId), fn);
  const people = (withExempt = false) =>
    run((tx) => dutyPeople(tx, { withExempt })).then((list) => list.map((p) => p.userId));
  const exemptOf = async (userId: string) =>
    (
      await db.owner
        .select({ exempt: householdMember.dutyExempt })
        .from(householdMember)
        .where(eq(householdMember.userId, userId))
    )[0]?.exempt;
  const task = async (userId: string) =>
    (
      await db.owner
        .select()
        .from(adminTask)
        .where(and(eq(adminTask.kind, "duty_exempt_with_duties"), eq(adminTask.relatedId, userId)))
    )[0];

  beforeAll(async () => {
    db = await startDatabase();
    const f = fixtures(db.owner);
    amapA = await f.createAmap("amap-a");
    admin = await f.createUser({ firstName: "Alix" });
    alice = await f.createUser({ firstName: "Alice", lastName: "Martin" });
    bob = await f.createUser({ firstName: "Bob" });
    await f.grantRole(amapA.id, admin.id, "admin");
    // Alice et Bob dans le même foyer : la dispense de l'une ne vaut pas pour l'autre.
    const householdId = uuidv7();
    await db.owner
      .insert(household)
      .values({ id: householdId, amapId: amapA.id, name: "Foyer Martin" });
    await db.owner.insert(householdMember).values([
      { amapId: amapA.id, householdId, userId: alice.id, isPrimary: true },
      { amapId: amapA.id, householdId, userId: bob.id },
    ]);
    farm = uuidv7();
    const producerId = uuidv7();
    await db.owner.insert(producer).values({ id: producerId, name: "Ferme des Saules" });
    await db.owner.insert(amapProducer).values({ id: farm, amapId: amapA.id, producerId });
    // Une permanence à venir pour Alice.
    const planId = uuidv7();
    const distributionId = uuidv7();
    await db.owner.insert(distribution).values({
      id: distributionId,
      amapId: amapA.id,
      date: "2099-01-07",
      startTime: "18:00",
      endTime: "19:30",
    });
    await db.owner.insert(dutyPlan).values({
      id: planId,
      amapId: amapA.id,
      quarterStart: "2099-01-01",
      opensAt: new Date("2098-11-15T00:00:00Z"),
      unavailabilityDeadline: new Date("2098-12-13T23:00:00Z"),
    });
    await db.owner.insert(dutySlot).values({
      amapId: amapA.id,
      dutyPlanId: planId,
      distributionId,
      userId: alice.id,
      position: 1,
    });
  }, 120_000);

  afterAll(async () => {
    await db?.stop();
  });

  it("sans dispense, tout membre d'un foyer actif est bénévole", async () => {
    expect((await people()).sort()).toEqual([alice.id, bob.id].sort());
  });

  it("devenue référente, Alice est dispensée d'office ; Bob, de son foyer, ne l'est pas", async () => {
    expect(
      await run((tx, ctx) =>
        saveMemberRoles(tx, ctx, { userId: alice.id, admin: false, referentOf: [farm] }),
      ),
    ).toEqual({ status: "saved" });
    expect(await exemptOf(alice.id)).toBe(true);
    expect(await exemptOf(bob.id)).toBe(false);
    expect(await people()).toEqual([bob.id]);
    // Avec les dispensés (pour afficher ses permanences déjà prévues), marquée.
    expect((await people(true)).sort()).toEqual([alice.id, bob.id].sort());
    // Sa permanence à venir reste au planning, et l'admin a une tâche pour la remplacer.
    expect(await db.owner.select().from(dutySlot)).toHaveLength(1);
    expect(await task(alice.id)).toMatchObject({
      details: { name: "Alice Martin", count: 1 },
      doneAt: null,
      archivedAt: null,
    });
    const [entry] = await db.owner
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, "duty_exempt"));
    expect(entry).toMatchObject({ after: { dutyExempt: true } });
  });

  it("un admin peut décocher la dispense d'une référente : la tâche est retirée", async () => {
    expect(
      await run((tx, ctx) =>
        saveMemberRoles(tx, ctx, {
          userId: alice.id,
          admin: false,
          referentOf: [farm],
          dutyExempt: false,
        }),
      ),
    ).toEqual({ status: "saved" });
    expect(await exemptOf(alice.id)).toBe(false);
    expect((await task(alice.id))?.archivedAt).not.toBeNull();
    // Un autre enregistrement de ses rôles ne la redispense pas d'office (elle était déjà
    // référente).
    await run((tx, ctx) =>
      saveMemberRoles(tx, ctx, { userId: alice.id, admin: true, referentOf: [farm] }),
    );
    expect(await exemptOf(alice.id)).toBe(false);
  });

  it("dispense hors rôle, cochée à la main pour Bob", async () => {
    await run((tx, ctx) =>
      saveMemberRoles(tx, ctx, { userId: bob.id, admin: false, referentOf: [], dutyExempt: true }),
    );
    expect(await exemptOf(bob.id)).toBe(true);
    // Pas de permanence à venir : pas de tâche.
    expect(await task(bob.id)).toBeUndefined();
    expect(await people()).toEqual([alice.id]);
  });

  it("refusé à qui n'est pas admin", async () => {
    await expect(
      run(
        (tx, ctx) =>
          saveMemberRoles(tx, ctx, {
            userId: bob.id,
            admin: false,
            referentOf: [],
            dutyExempt: false,
          }),
        bob.id,
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
