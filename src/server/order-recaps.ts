import { and, asc, eq, gte, inArray, isNull, lt } from "drizzle-orm";

import type { Database } from "@/db/client";
import { withAmapContext, type AmapContext } from "@/db/context";
import {
  amap,
  amapProducer,
  cheque,
  distribution,
  household,
  householdMember,
  orderPeriod,
  producer,
  user,
} from "@/db/schema";
import { addMonths } from "@/domain/distributions";
import { dedupeKey } from "@/domain/notifications";
import { formatDate } from "@/i18n/dates";

import { orderRecapEmail } from "./email/order-recap-email";
import { sendNotification, type Notification, type NotifyDeps } from "./email/notify";

// Récapitulatif de commande à la clôture (fiche #166, ADR 0053). La tâche horaire, après les
// ouvertures et clôtures automatiques, envoie à chaque membre des foyers qui ont commandé un
// email avec leurs chèques, tels que calculés à la clôture (avoirs déduits). Une seule fois par
// personne et par période : clé de dédoublonnage du journal des emails. Une clôture faite à la
// main par l'admin est prise au passage suivant de la tâche (dans l'heure).

/** Une période clôturée reste « à récapituler » pendant 7 jours : de quoi rattraper une panne. */
const RECAP_WINDOW_MS = 7 * 24 * 3600 * 1000;

export type RecapReport = {
  amapId: string;
  month: string;
  sent: number;
  skipped: number;
  failed: number;
};

type RecapPlan = {
  periodId: string;
  month: string;
  handOverOn: string | null;
  notifications: Notification[];
};

export async function runOrderRecaps(
  db: Database,
  now = new Date(),
  deps?: NotifyDeps,
  baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
): Promise<RecapReport[]> {
  const amaps = await db
    .select({ id: amap.id, slug: amap.slug, name: amap.name, theme: amap.theme })
    .from(amap)
    .orderBy(asc(amap.id));
  const report: RecapReport[] = [];
  for (const target of amaps) {
    // Accès de confiance « closing_job » : sans compte connecté, la Row Level Security ne
    // montrerait ni foyers ni chèques (S12, S13).
    const ctx: AmapContext = { amapId: target.id, userId: null, trusted: "closing_job" };
    const plans: RecapPlan[] = await withAmapContext(db, ctx, async (tx) => {
      const periods = await tx
        .select({ id: orderPeriod.id, month: orderPeriod.month, closedAt: orderPeriod.closedAt })
        .from(orderPeriod)
        .where(
          and(
            eq(orderPeriod.status, "closed"),
            gte(orderPeriod.closedAt, new Date(now.getTime() - RECAP_WINDOW_MS)),
          ),
        )
        .orderBy(asc(orderPeriod.month));
      const result: RecapPlan[] = [];
      for (const period of periods) {
        const month = period.month.slice(0, 7);
        const cheques = await tx
          .select({
            householdId: cheque.householdId,
            producer: producer.name,
            checkPayee: amapProducer.checkPayee,
            amountCents: cheque.expectedCents,
          })
          .from(cheque)
          .innerJoin(producer, eq(producer.id, cheque.producerId))
          .innerJoin(
            amapProducer,
            and(
              eq(amapProducer.producerId, cheque.producerId),
              eq(amapProducer.amapId, cheque.amapId),
            ),
          )
          .where(and(eq(cheque.orderPeriodId, period.id), isNull(cheque.archivedAt)))
          .orderBy(asc(producer.name));
        const households = [...new Set(cheques.map((c) => c.householdId))];
        if (households.length === 0) continue;
        // Les chèques se remettent à la première distribution ouverte du mois commandé.
        const [first] = await tx
          .select({ date: distribution.date })
          .from(distribution)
          .where(
            and(
              gte(distribution.date, `${month}-01`),
              lt(distribution.date, `${addMonths(month, 1)}-01`),
              eq(distribution.isOpen, true),
            ),
          )
          .orderBy(asc(distribution.date))
          .limit(1);
        const handOverOn = first ? formatDate(`${first.date}T12:00:00Z`, "EEEE d MMMM") : null;
        const members = await tx
          .select({
            householdId: householdMember.householdId,
            userId: user.id,
            email: user.email,
            firstName: user.firstName,
          })
          .from(householdMember)
          .innerJoin(household, eq(household.id, householdMember.householdId))
          .innerJoin(user, eq(user.id, householdMember.userId))
          .where(
            and(
              inArray(householdMember.householdId, households),
              isNull(householdMember.archivedAt),
              isNull(household.archivedAt),
            ),
          )
          .orderBy(asc(user.firstName));
        const monthLabel = formatDate(`${month}-01T12:00:00Z`, "MMMM");
        const orderUrl = new URL(`/${target.slug}/famille/cheques`, baseUrl).toString();
        result.push({
          periodId: period.id,
          month,
          handOverOn,
          notifications: members.map((m) => {
            const own = cheques.filter((c) => c.householdId === m.householdId);
            return {
              amapId: target.id,
              userId: m.userId,
              template: "order_recap",
              dedupeKey: dedupeKey("order_recap", m.userId, period.id),
              to: m.email,
              content: orderRecapEmail({
                amap: { name: target.name, theme: target.theme },
                firstName: m.firstName,
                month: monthLabel,
                cheques: own,
                totalCents: own.reduce((sum, c) => sum + c.amountCents, 0),
                handOverOn,
                orderUrl,
              }),
            };
          }),
        });
      }
      return result;
    });
    for (const plan of plans) {
      const counts = { sent: 0, skipped: 0, failed: 0 };
      // Un envoi après l'autre, chacun dans sa transaction : un échec n'annule pas les autres.
      for (const notification of plan.notifications) {
        const result = await withAmapContext(db, ctx, (tx) =>
          sendNotification(tx, notification, deps),
        );
        if (result.status === "sent") counts.sent += 1;
        else if (result.status === "duplicate") counts.skipped += 1;
        else counts.failed += 1;
      }
      report.push({ amapId: target.id, month: plan.month, ...counts });
    }
  }
  return report;
}
