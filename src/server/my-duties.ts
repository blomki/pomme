import { and, asc, eq, inArray, sql } from "drizzle-orm";

import type { Transaction } from "@/db/client";
import type { AmapContext } from "@/db/context";
import { amap, distribution, dutyPlan, dutySlot } from "@/db/schema";
import { byQuarter, shownQuarters, upcomingDuties } from "@/domain/my-duties";
import { parisDay } from "@/domain/order-periods";
import { contactLinks } from "@/domain/phone";

import { myHousehold } from "./orders";

// « Mes permanences » (fiche #146, ADR 0052) : les distributions où l'amapien connecté est
// bénévole, sur le trimestre en cours et le prochain, d'après les plannings envoyés seulement.
// Avec les autres bénévoles de chaque distribution, et de quoi les joindre (« Appeler »,
// « Écrire sur Signal », ADR 0040) : leurs noms et numéros sont déjà sur la feuille d'émargement.
// Mes cases : Row Level Security (AMAP courante). Les autres bénévoles : fonction de base
// my_duty_mates (migration 0049), car un amapien ne lit pas les comptes des autres foyers.

export type DutyMate = { name: string; links: { tel: string; signal: string } | null };

export type MyDuty = {
  distributionId: string;
  date: string;
  startTime: string;
  endTime: string;
  /** Les autres bénévoles de la distribution, dans l'ordre des places. */
  mates: DutyMate[];
};

export type MyDutiesView =
  | { status: "no_household" }
  | {
      status: "ready";
      /** Lieu de distribution de l'AMAP, ou "" s'il n'est pas renseigné. */
      place: string;
      /** Trimestres dont le planning est envoyé, avec mes permanences à venir. */
      quarters: Array<{ quarterStart: string; duties: MyDuty[] }>;
      /** Aucun planning envoyé pour le trimestre en cours ni le prochain. */
      noPlan: boolean;
    };

export async function getMyDuties(
  tx: Transaction,
  ctx: AmapContext,
  now = new Date(),
): Promise<MyDutiesView> {
  if (!(await myHousehold(tx, ctx))) return { status: "no_household" };
  const today = parisDay(now);
  const plans = await tx
    .select({ id: dutyPlan.id, quarterStart: dutyPlan.quarterStart })
    .from(dutyPlan)
    .where(and(inArray(dutyPlan.quarterStart, shownQuarters(today)), eq(dutyPlan.status, "sent")));
  const [place] = await tx
    .select({ place: amap.distributionPlace })
    .from(amap)
    .where(eq(amap.id, ctx.amapId!));
  const base = { status: "ready" as const, place: place?.place ?? "" };
  if (plans.length === 0) return { ...base, quarters: [], noPlan: true };

  const mineRows = await tx
    .select({
      distributionId: dutySlot.distributionId,
      date: distribution.date,
      startTime: distribution.startTime,
      endTime: distribution.endTime,
      isOpen: distribution.isOpen,
    })
    .from(dutySlot)
    .innerJoin(distribution, eq(distribution.id, dutySlot.distributionId))
    .where(
      and(
        inArray(
          dutySlot.dutyPlanId,
          plans.map((p) => p.id),
        ),
        eq(dutySlot.userId, ctx.userId!),
      ),
    )
    .orderBy(asc(distribution.date));
  const mine = upcomingDuties(mineRows, today);
  const mates =
    mine.length === 0
      ? []
      : (
          await tx.execute<{
            distribution_id: string;
            first_name: string;
            last_name: string;
            phone: string | null;
          }>(sql`select * from my_duty_mates()`)
        ).rows;
  const duties: MyDuty[] = mine.map((s) => ({
    distributionId: s.distributionId,
    date: s.date,
    startTime: s.startTime.slice(0, 5),
    endTime: s.endTime.slice(0, 5),
    mates: mates
      .filter((m) => m.distribution_id === s.distributionId)
      .map((m) => ({
        name: `${m.first_name} ${m.last_name}`.trim(),
        links: contactLinks(m.phone),
      })),
  }));
  return { ...base, quarters: byQuarter(duties), noPlan: false };
}
