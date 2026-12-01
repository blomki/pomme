import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { withAmapContext, type AmapContext } from "@/db/context";
import { amap, distribution, dutyPlan } from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import { periodInstants } from "@/domain/order-periods";
import { ForbiddenError } from "@/server/auth/errors";
import {
  createMissingQuarterDistributions,
  getQuarterGaps,
  quarterGapTasks,
} from "@/server/duty-plans";
import { blockingTasks } from "@/server/producers";

import { startDatabase, type TestDatabase } from "./helpers/database";
import { fixtures } from "./helpers/fixtures";

// Mois du prochain trimestre sans distribution (fiche #158), avec la vraie base et la RLS.
// Le 1er décembre 2026 : période de réponse du trimestre de janvier à mars ouverte.
const NOW = new Date("2026-12-01T10:00:00Z");

describe("Mois du trimestre sans distribution (#158)", () => {
  let db: TestDatabase;
  let amapA: { id: string };
  let amapB: { id: string };
  let admin: { id: string };
  let referent: { id: string };

  const as = (userId: string, amapId = amapA.id): AmapContext => ({
    amapId,
    userId,
    secondFactorVerified: true,
  });
  const inA = <T>(fn: Parameters<typeof withAmapContext<T>>[2], actor = admin.id) =>
    withAmapContext(db.app, as(actor), fn);

  beforeAll(async () => {
    db = await startDatabase();
    const f = fixtures(db.owner);
    amapA = await f.createAmap("amap-trimestre");
    amapB = await f.createAmap("amap-trimestre-autre");
    admin = await f.createUser();
    referent = await f.createUser();
    await f.grantRole(amapA.id, admin.id, "admin");
    await f.grantRole(amapA.id, referent.id, "referent");
    // Janvier seulement ; et des distributions de février dans une autre AMAP (RLS).
    await db.owner.insert(distribution).values([
      ...["2027-01-07", "2027-01-14"].map((date) => ({
        amapId: amapA.id,
        date,
        startTime: "18:00",
        endTime: "19:30",
      })),
      { amapId: amapB.id, date: "2027-02-04", startTime: "18:00", endTime: "19:30" },
    ]);
    const instants = periodInstants("2026-11-22", "2026-12-13");
    await db.owner.insert(dutyPlan).values({
      id: uuidv7(),
      amapId: amapA.id,
      quarterStart: "2027-01-01",
      opensAt: instants.opensAt,
      unavailabilityDeadline: instants.closesAt,
    });
  }, 120_000);

  afterAll(async () => {
    await db?.stop();
  });

  it("repère les mois vides du trimestre, sans voir l'autre AMAP", async () => {
    expect(await inA((tx, ctx) => getQuarterGaps(tx, ctx, "2027-01-01"))).toEqual({
      quarterStart: "2027-01-01",
      missing: ["2027-02", "2027-03"],
      configured: false,
    });
  });

  it("tâche « Bloquant » pendant la période de réponse", async () => {
    expect(await inA((tx) => quarterGapTasks(tx, NOW))).toEqual([
      {
        kind: "quarter_without_distributions",
        quarterStart: "2027-01-01",
        months: ["2027-02", "2027-03"],
      },
    ]);
    const tasks = await inA((tx, ctx) => blockingTasks(tx, ctx, NOW));
    expect(tasks).toContainEqual(
      expect.objectContaining({ kind: "quarter_without_distributions" }),
    );
    // Après la date limite : plus de tâche.
    expect(await inA((tx) => quarterGapTasks(tx, new Date("2026-12-20T10:00:00Z")))).toEqual([]);
  });

  it("sans distribution habituelle, refuse de créer", async () => {
    expect(
      await inA((tx, ctx) =>
        createMissingQuarterDistributions(tx, ctx, { quarterStart: "2027-01-01" }),
      ),
    ).toEqual({ status: "no_settings" });
  });

  it("crée les mois manquants au jour habituel, sans toucher janvier ; relancer ne crée rien (accès autorisé)", async () => {
    await db.owner
      .update(amap)
      .set({
        settings: {
          distributionWeekday: 4,
          distributionStartTime: "18:00",
          distributionEndTime: "19:30",
        },
      })
      .where(eq(amap.id, amapA.id));
    const result = await inA((tx, ctx) =>
      createMissingQuarterDistributions(tx, ctx, { quarterStart: "2027-01-01" }),
    );
    // Jeudis de février (4) et mars 2027 (4).
    expect(result).toEqual({ status: "generated", created: 8, months: ["2027-02", "2027-03"] });
    const rows = await db.owner
      .select()
      .from(distribution)
      .where(eq(distribution.amapId, amapA.id));
    expect(rows.filter((r) => r.date.startsWith("2027-01"))).toHaveLength(2);
    expect(await inA((tx, ctx) => getQuarterGaps(tx, ctx, "2027-01-01"))).toMatchObject({
      missing: [],
      configured: true,
    });
    expect(
      await inA((tx, ctx) =>
        createMissingQuarterDistributions(tx, ctx, { quarterStart: "2027-01-01" }),
      ),
    ).toEqual({ status: "generated", created: 0, months: [] });
    expect(await inA((tx) => quarterGapTasks(tx, NOW))).toEqual([]);
  });

  it("refuse le référent (accès refusé) et un trimestre mal formé", async () => {
    await expect(
      inA(
        (tx, ctx) => createMissingQuarterDistributions(tx, ctx, { quarterStart: "2027-01-01" }),
        referent.id,
      ),
    ).rejects.toThrow(ForbiddenError);
    expect(
      await inA((tx, ctx) =>
        createMissingQuarterDistributions(tx, ctx, { quarterStart: "2027-02-01" }),
      ),
    ).toEqual({ status: "invalid" });
  });
});
