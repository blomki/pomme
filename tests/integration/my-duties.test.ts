import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { withAmapContext, type AmapContext } from "@/db/context";
import { distribution, dutyPlan, dutySlot, household, householdMember } from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import { periodInstants } from "@/domain/order-periods";
import { getMyDuties } from "@/server/my-duties";

import { startDatabase, type TestDatabase } from "./helpers/database";
import { fixtures } from "./helpers/fixtures";

// « Mes permanences » (fiche #146), avec la vraie base et la Row Level Security.
// Le 1er décembre 2026 : trimestre en cours d'octobre à décembre, prochain de janvier à mars.
const NOW = new Date("2026-12-01T10:00:00Z");

describe("Mes permanences (#146)", () => {
  let db: TestDatabase;
  let amapA: { id: string };
  let amapB: { id: string };
  let me: { id: string };
  let mate: { id: string };
  let noHousehold: { id: string };
  let other: { id: string };
  const d = {} as Record<"past" | "dec3" | "dec10" | "dec17" | "jan7" | "other", string>;

  const run = <T>(userId: string, fn: Parameters<typeof withAmapContext<T>>[2], amapId?: string) =>
    withAmapContext(
      db.app,
      { amapId: amapId ?? amapA.id, userId, secondFactorVerified: false } satisfies AmapContext,
      fn,
    );

  beforeAll(async () => {
    db = await startDatabase();
    const f = fixtures(db.owner);
    amapA = await f.createAmap("amap-mes-permanences");
    amapB = await f.createAmap("amap-mes-permanences-autre");
    me = await f.createUser({ firstName: "Camille", lastName: "Martin" });
    mate = await f.createUser({ firstName: "Dominique", lastName: "Petit", phone: "+33612345678" });
    noHousehold = await f.createUser();
    other = await f.createUser();
    await f.grantRole(amapA.id, noHousehold.id, "admin");
    for (const [amapId, p] of [
      [amapA.id, me],
      [amapA.id, mate],
      [amapB.id, other],
    ] as const) {
      const id = uuidv7();
      await db.owner.insert(household).values({ id, amapId, name: `Foyer ${p.id.slice(-4)}` });
      await db.owner
        .insert(householdMember)
        .values({ amapId, householdId: id, userId: p.id, isPrimary: true });
    }
    const dates = {
      past: "2026-11-26",
      dec3: "2026-12-03",
      dec10: "2026-12-10",
      dec17: "2026-12-17",
      jan7: "2027-01-07",
    } as const;
    for (const [key, date] of Object.entries(dates)) {
      d[key as keyof typeof dates] = uuidv7();
      await db.owner.insert(distribution).values({
        id: d[key as keyof typeof dates],
        amapId: amapA.id,
        date,
        startTime: "18:00",
        endTime: "19:30",
        ...(key === "dec17" ? { isOpen: false, closedReason: "Vacances" } : {}),
      });
    }
    d.other = uuidv7();
    await db.owner.insert(distribution).values({
      id: d.other,
      amapId: amapB.id,
      date: "2026-12-03",
      startTime: "18:00",
      endTime: "19:30",
    });
    const plan = async (amapId: string, quarterStart: string, status: "draft" | "sent") => {
      const id = uuidv7();
      const instants = periodInstants("2026-09-01", "2026-09-15");
      await db.owner.insert(dutyPlan).values({
        id,
        amapId,
        quarterStart,
        opensAt: instants.opensAt,
        unavailabilityDeadline: instants.closesAt,
        status,
      });
      return id;
    };
    const current = await plan(amapA.id, "2026-10-01", "sent");
    const draft = await plan(amapA.id, "2027-01-01", "draft");
    const otherPlan = await plan(amapB.id, "2026-10-01", "sent");
    const slot = (
      dutyPlanId: string,
      amapId: string,
      distributionId: string,
      userId: string,
      position: number,
    ) => ({
      amapId,
      dutyPlanId,
      distributionId,
      userId,
      position,
    });
    await db.owner.insert(dutySlot).values([
      slot(current, amapA.id, d.past, me.id, 1),
      slot(current, amapA.id, d.dec3, mate.id, 1),
      slot(current, amapA.id, d.dec3, me.id, 2),
      slot(current, amapA.id, d.dec10, mate.id, 1),
      slot(current, amapA.id, d.dec17, me.id, 1),
      // Brouillon du prochain trimestre : pas encore visible.
      slot(draft, amapA.id, d.jan7, me.id, 1),
      slot(otherPlan, amapB.id, d.other, other.id, 1),
    ]);
  });

  it("montre mes permanences à venir des plannings envoyés, avec les autres bénévoles", async () => {
    expect(await run(me.id, (tx, ctx) => getMyDuties(tx, ctx, NOW))).toEqual({
      status: "ready",
      place: expect.any(String),
      noPlan: false,
      quarters: [
        {
          quarterStart: "2026-10-01",
          duties: [
            {
              distributionId: d.dec3,
              date: "2026-12-03",
              startTime: "18:00",
              endTime: "19:30",
              mates: [
                {
                  name: "Dominique Petit",
                  links: {
                    tel: "tel:+33612345678",
                    signal: expect.stringContaining("33612345678"),
                  },
                },
              ],
            },
          ],
        },
      ],
    });
  });

  it("ne montre ni le passé, ni une distribution fermée, ni un brouillon", async () => {
    const view = await run(me.id, (tx, ctx) => getMyDuties(tx, ctx, NOW));
    const dates =
      view.status === "ready" ? view.quarters.flatMap((q) => q.duties.map((x) => x.date)) : [];
    expect(dates).toEqual(["2026-12-03"]);
  });

  it("la fonction my_duty_mates ne donne que les bénévoles de mes distributions envoyées", async () => {
    const rows = await run(me.id, (tx) =>
      tx.execute<{ distribution_id: string; user_id: string }>(sql`select * from my_duty_mates()`),
    );
    // Pas Dominique le 10 décembre (je n'y suis pas), ni le brouillon de janvier.
    expect(rows.rows.map((r) => [r.distribution_id, r.user_id])).toEqual([[d.dec3, mate.id]]);
    // Sans contexte d'AMAP ni de personne : rien.
    const none = await withAmapContext(db.app, { amapId: null, userId: null }, (tx) =>
      tx.execute(sql`select * from my_duty_mates()`),
    );
    expect(none.rows).toEqual([]);
  });

  it("dit quand aucun planning n'est envoyé", async () => {
    const later = new Date("2027-04-02T10:00:00Z");
    expect(await run(me.id, (tx, ctx) => getMyDuties(tx, ctx, later))).toMatchObject({
      status: "ready",
      quarters: [],
      noPlan: true,
    });
  });

  it("sans foyer dans l'AMAP, rien à montrer", async () => {
    expect(await run(noHousehold.id, (tx, ctx) => getMyDuties(tx, ctx, NOW))).toEqual({
      status: "no_household",
    });
  });

  it("isolation entre AMAP : une personne d'une autre AMAP ne voit pas ces permanences", async () => {
    expect(await run(other.id, (tx, ctx) => getMyDuties(tx, ctx, NOW))).toEqual({
      status: "no_household",
    });
    const view = await run(other.id, (tx, ctx) => getMyDuties(tx, ctx, NOW), amapB.id);
    const ids =
      view.status === "ready"
        ? view.quarters.flatMap((q) => q.duties.map((x) => x.distributionId))
        : [];
    expect(ids).toEqual([d.other]);
  });
});
