import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { withAmapContext, type AmapContext } from "@/db/context";
import { adminTask, auditLog, distribution } from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import { ForbiddenError } from "@/server/auth/errors";
import { updateDistribution } from "@/server/distributions";

import { startDatabase, type TestDatabase } from "./helpers/database";
import { fixtures } from "./helpers/fixtures";

// Modifier la date d'une distribution (fiche #159), avec la vraie base et la RLS.
const TODAY = "2026-12-01";

describe("Modifier une distribution (#159)", () => {
  let db: TestDatabase;
  let amapA: { id: string };
  let amapB: { id: string };
  let admin: { id: string };
  let adminB: { id: string };
  let referent: { id: string };
  const ids = { jan1: uuidv7(), jan8: uuidv7(), past: uuidv7() };

  const as = (userId: string, amapId: string): AmapContext => ({
    amapId,
    userId,
    secondFactorVerified: true,
  });
  const move = (input: Record<string, unknown>, actor?: { id: string }, amapId?: string) =>
    withAmapContext(db.app, as((actor ?? admin).id, amapId ?? amapA.id), (tx, ctx) =>
      updateDistribution(tx, ctx, { startTime: "18:00", endTime: "19:30", ...input }, TODAY),
    );
  const dateOf = async (id: string) =>
    (await db.owner.select().from(distribution).where(eq(distribution.id, id)))[0];
  const tasks = (id: string) =>
    db.owner
      .select()
      .from(adminTask)
      .where(and(eq(adminTask.kind, "distribution_moved"), eq(adminTask.relatedId, id)));

  beforeAll(async () => {
    db = await startDatabase();
    const f = fixtures(db.owner);
    amapA = await f.createAmap("amap-deplacement");
    amapB = await f.createAmap("amap-deplacement-autre");
    admin = await f.createUser();
    adminB = await f.createUser();
    referent = await f.createUser();
    await f.grantRole(amapA.id, admin.id, "admin");
    await f.grantRole(amapB.id, adminB.id, "admin");
    await f.grantRole(amapA.id, referent.id, "referent");
    const at = (id: string, date: string) => ({
      id,
      amapId: amapA.id,
      date,
      startTime: "18:00",
      endTime: "19:30",
    });
    await db.owner
      .insert(distribution)
      .values([at(ids.jan1, "2027-01-01"), at(ids.jan8, "2027-01-08"), at(ids.past, "2026-11-26")]);
  }, 120_000);

  afterAll(async () => {
    await db?.stop();
  });

  it("l'admin déplace une distribution au lendemain, avec une tâche et le journal (accès autorisé)", async () => {
    expect(
      await move({
        distributionId: ids.jan1,
        date: "2027-01-02",
        startTime: "17:30",
        endTime: "19:00",
      }),
    ).toEqual({ status: "updated" });
    expect(await dateOf(ids.jan1)).toMatchObject({
      date: "2027-01-02",
      startTime: "17:30:00",
      endTime: "19:00:00",
    });
    expect(await tasks(ids.jan1)).toEqual([
      expect.objectContaining({
        details: { from: "2027-01-01", to: "2027-01-02" },
        dueDate: "2027-01-01",
        archivedAt: null,
      }),
    ]);
    const journal = await db.owner
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityId, ids.jan1), eq(auditLog.action, "update")));
    expect(journal).toEqual([
      expect.objectContaining({
        actorUserId: admin.id,
        before: { date: "2027-01-01", startTime: "18:00", endTime: "19:30" },
        after: { date: "2027-01-02", startTime: "17:30", endTime: "19:00" },
      }),
    ]);
  });

  it("un second déplacement garde la date d'origine ; revenir à cette date retire la tâche", async () => {
    await move({ distributionId: ids.jan1, date: "2027-01-03" });
    expect((await tasks(ids.jan1))[0]?.details).toEqual({ from: "2027-01-01", to: "2027-01-03" });
    await move({ distributionId: ids.jan1, date: "2027-01-01" });
    expect((await tasks(ids.jan1))[0]?.archivedAt).not.toBeNull();
    expect((await dateOf(ids.jan1))?.date).toBe("2027-01-01");
  });

  it("refuse un autre mois, une date passée, une distribution passée, un jour déjà pris", async () => {
    expect(await move({ distributionId: ids.jan1, date: "2027-02-01" })).toEqual({
      status: "invalid",
      problems: ["other_month"],
    });
    expect(await move({ distributionId: ids.past, date: "2026-11-27" })).toEqual({
      status: "invalid",
      problems: ["past"],
    });
    expect(await move({ distributionId: ids.jan1, date: "2027-01-08" })).toEqual({
      status: "date_taken",
    });
    expect(await move({ distributionId: uuidv7(), date: "2027-01-09" })).toEqual({
      status: "not_found",
    });
    expect(await move({ distributionId: "pas-un-id", date: "2027-01-09" })).toEqual({
      status: "invalid",
      problems: [],
    });
    expect((await dateOf(ids.jan1))?.date).toBe("2027-01-01");
  });

  it("refuse le référent et l'admin d'une autre AMAP (accès refusé)", async () => {
    await expect(move({ distributionId: ids.jan1, date: "2027-01-02" }, referent)).rejects.toThrow(
      ForbiddenError,
    );
    // L'admin d'une autre AMAP ne voit pas la distribution (Row Level Security).
    expect(await move({ distributionId: ids.jan1, date: "2027-01-02" }, adminB, amapB.id)).toEqual({
      status: "not_found",
    });
    expect((await dateOf(ids.jan1))?.date).toBe("2027-01-01");
  });
});
