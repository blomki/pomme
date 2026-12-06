import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  amapProducer,
  cheque,
  distribution,
  household,
  householdMember,
  notificationLog,
  orderPeriod,
  producer,
} from "@/db/schema";
import { uuidv7 } from "@/db/uuid";
import { periodInstants } from "@/domain/order-periods";
import type { EmailContent } from "@/server/email/mailer";
import { runOrderRecaps } from "@/server/order-recaps";
import { createRateLimiter } from "@/server/rate-limit";

import { startDatabase, type TestDatabase } from "./helpers/database";
import { fixtures } from "./helpers/fixtures";

// Récapitulatif de commande envoyé à la clôture (fiche #166), avec la vraie base et la RLS.
// Commandes de décembre 2026, clôturées le 25 novembre au soir.
const NOW = new Date("2026-11-26T10:00:00Z");
// Espaces insécables des montants (formatEuros) remplacées par une espace simple.
const plain = (s: string) => s.replace(/[\xa0\u{202f}]/gu, " ");

describe("Récapitulatif de commande à la clôture (#166)", () => {
  let db: TestDatabase;
  let amapA: { id: string };
  let amapB: { id: string };
  const people = {} as Record<
    "camille" | "dominique" | "ancien" | "sansCommande" | "autre",
    { id: string; email: string }
  >;
  const sent: Array<{ to: string; content: EmailContent }> = [];
  const deps = {
    transport: {
      async send(to: string, content: EmailContent) {
        sent.push({ to, content });
        return { providerId: `<recap-${sent.length}@brevo.test>` };
      },
    },
    recipientLimiter: createRateLimiter({ limit: 100, windowMs: 60_000 }),
    globalLimiter: createRateLimiter({ limit: 100, windowMs: 60_000 }),
  };

  beforeAll(async () => {
    db = await startDatabase();
    const f = fixtures(db.owner);
    amapA = await f.createAmap("amap-recap");
    amapB = await f.createAmap("amap-recap-autre");
    people.camille = await f.createUser({ firstName: "Camille" });
    people.dominique = await f.createUser({ firstName: "Dominique" });
    people.ancien = await f.createUser({ firstName: "Ancien" });
    people.sansCommande = await f.createUser({ firstName: "Eli" });
    people.autre = await f.createUser({ firstName: "Fanny" });

    const farm = uuidv7();
    const bakery = uuidv7();
    await db.owner.insert(producer).values([
      { id: farm, name: "Ferme de la Mimarnel" },
      { id: bakery, name: "Boulangerie des Trois Moulins" },
    ]);
    await db.owner.insert(amapProducer).values([
      { amapId: amapA.id, producerId: farm, checkPayee: "Ferme de la Mimarnel" },
      { amapId: amapA.id, producerId: bakery, checkPayee: "EURL des Trois Moulins" },
      { amapId: amapB.id, producerId: farm, checkPayee: "Ferme de la Mimarnel" },
    ]);

    const homeA = uuidv7();
    const homeEmpty = uuidv7();
    const homeB = uuidv7();
    await db.owner.insert(household).values([
      { id: homeA, amapId: amapA.id, name: "Foyer Martin" },
      { id: homeEmpty, amapId: amapA.id, name: "Foyer Petit" },
      { id: homeB, amapId: amapB.id, name: "Foyer Bernard" },
    ]);
    await db.owner.insert(householdMember).values([
      { amapId: amapA.id, householdId: homeA, userId: people.camille.id, isPrimary: true },
      { amapId: amapA.id, householdId: homeA, userId: people.dominique.id, isPrimary: false },
      // Ancien membre du foyer : plus d'email.
      {
        amapId: amapA.id,
        householdId: homeA,
        userId: people.ancien.id,
        isPrimary: false,
        archivedAt: new Date("2026-10-01T00:00:00Z"),
      },
      { amapId: amapA.id, householdId: homeEmpty, userId: people.sansCommande.id, isPrimary: true },
      { amapId: amapB.id, householdId: homeB, userId: people.autre.id, isPrimary: true },
    ]);

    // Remise des chèques de décembre : la dernière distribution de novembre après la clôture du
    // 25, soit le 26 (ADR 0064).
    await db.owner.insert(distribution).values([
      { amapId: amapA.id, date: "2026-11-19", startTime: "18:00", endTime: "19:30" },
      { amapId: amapA.id, date: "2026-11-26", startTime: "18:00", endTime: "19:30" },
      { amapId: amapA.id, date: "2026-12-03", startTime: "18:00", endTime: "19:30" },
      { amapId: amapA.id, date: "2026-12-10", startTime: "18:00", endTime: "19:30" },
    ]);

    const closed = (
      amapId: string,
      month: string,
      opensOn: string,
      closesOn: string,
      closedAt: Date,
    ) => {
      const id = uuidv7();
      return {
        id,
        row: {
          id,
          amapId,
          month: `${month}-01`,
          ...periodInstants(opensOn, closesOn),
          status: "closed" as const,
          closedAt,
        },
      };
    };
    const december = closed(
      amapA.id,
      "2026-12",
      "2026-11-15",
      "2026-11-25",
      new Date("2026-11-25T23:00:00Z"),
    );
    // Clôturée il y a plus de 7 jours : plus de récapitulatif.
    const november = closed(
      amapA.id,
      "2026-11",
      "2026-10-15",
      "2026-10-25",
      new Date("2026-10-25T22:00:00Z"),
    );
    const decemberB = closed(
      amapB.id,
      "2026-12",
      "2026-11-15",
      "2026-11-25",
      new Date("2026-11-25T23:00:00Z"),
    );
    await db.owner.insert(orderPeriod).values([december.row, november.row, decemberB.row]);
    const c = (
      amapId: string,
      householdId: string,
      producerId: string,
      orderPeriodId: string,
      grossCents: number,
      creditsCents = 0,
    ) => ({
      amapId,
      householdId,
      producerId,
      orderPeriodId,
      grossCents,
      creditsCents,
      expectedCents: grossCents - creditsCents,
    });
    await db.owner
      .insert(cheque)
      .values([
        c(amapA.id, homeA, farm, december.id, 4000, 350),
        c(amapA.id, homeA, bakery, december.id, 500),
        c(amapA.id, homeA, farm, november.id, 900),
        c(amapB.id, homeB, farm, decemberB.id, 700),
      ]);
  }, 120_000);

  afterAll(async () => {
    await db?.stop();
  });

  it("envoie à chaque membre actif des foyers qui ont commandé, avec les chèques de la clôture", async () => {
    const report = await runOrderRecaps(db.app, NOW, deps, "https://pomme.example");
    expect(report).toEqual(
      expect.arrayContaining([
        { amapId: amapA.id, month: "2026-12", sent: 2, skipped: 0, failed: 0 },
        { amapId: amapB.id, month: "2026-12", sent: 1, skipped: 0, failed: 0 },
      ]),
    );
    expect(report).toHaveLength(2);
    expect(sent.map((s) => s.to).sort()).toEqual(
      [people.camille.email, people.dominique.email, people.autre.email].sort(),
    );
    const camille = sent.find((s) => s.to === people.camille.email)!.content;
    const text = plain(camille.text);
    expect(camille.subject).toBe("AMAP amap-recap : récapitulatif de votre commande de décembre");
    expect(text).toContain("Bonjour Camille,");
    // Montants des chèques calculés à la clôture, avoir déduit ; producteurs par nom.
    expect(text).toContain(
      "- Ordre : EURL des Trois Moulins (Boulangerie des Trois Moulins) : 5,00 €",
    );
    expect(text).toContain("- Ordre : Ferme de la Mimarnel : 36,50 €");
    expect(text).toContain("Total : 41,50 €");
    expect(text).toContain("lors de la distribution du jeudi 26 novembre");
    // Aucune distribution dans l'autre AMAP : la date n'est pas encore connue.
    expect(plain(sent.find((s) => s.to === people.autre.email)!.content.text)).toContain(
      "Date de remise des chèques pas encore connue",
    );
    expect(text).toContain("https://pomme.example/amap-recap/famille/cheques");
    // L'autre AMAP ne voit que son foyer.
    expect(sent.find((s) => s.to === people.autre.email)!.content.text).not.toContain(
      "Trois Moulins",
    );
  });

  it("une seule fois : le passage suivant de la tâche ne renvoie rien", async () => {
    const count = sent.length;
    const again = await runOrderRecaps(db.app, new Date("2026-11-26T11:00:00Z"), deps);
    expect(again).toEqual(
      expect.arrayContaining([
        { amapId: amapA.id, month: "2026-12", sent: 0, skipped: 2, failed: 0 },
      ]),
    );
    expect(sent).toHaveLength(count);
    const logged = await db.owner
      .select({ status: notificationLog.status })
      .from(notificationLog)
      .where(eq(notificationLog.template, "order_recap"));
    expect(logged).toHaveLength(3);
    expect(logged.every((l) => l.status === "sent")).toBe(true);
  });

  it("plus rien une semaine après la clôture", async () => {
    expect(await runOrderRecaps(db.app, new Date("2026-12-04T10:00:00Z"), deps)).toEqual([]);
  });
});
