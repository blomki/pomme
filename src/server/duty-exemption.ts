import { and, count, eq, gte, isNull } from "drizzle-orm";

import type { Transaction } from "@/db/client";
import type { AmapContext } from "@/db/context";
import { distribution, dutySlot, householdMember, user } from "@/db/schema";
import { exemptionFollowUp } from "@/domain/duty-exemption";
import { parisDay } from "@/domain/order-periods";

import { addFollowUpTask, dropFollowUpTask } from "./admin-tasks";
import { writeAuditLog } from "./audit";

/**
 * Pose ou lève la dispense de permanences d'une personne dans l'AMAP courante (fiche #194).
 * Appelée dans la transaction d'une action admin (rôles, dispense), après requireRole.
 * - Changement inscrit au journal.
 * - Devenue dispensée avec des permanences à venir : elles restent au planning, et l'admin a une
 *   tâche « À suivre » pour la remplacer (une par personne, sans doublon). Dispense levée : la
 *   tâche est retirée.
 * Renvoie vrai si la dispense a changé.
 */
export async function applyDutyExemption(
  tx: Transaction,
  ctx: AmapContext,
  userId: string,
  exempt: boolean,
  now = new Date(),
): Promise<boolean> {
  const [member] = await tx
    .select({ id: householdMember.id, exempt: householdMember.dutyExempt })
    .from(householdMember)
    .where(and(eq(householdMember.userId, userId), isNull(householdMember.archivedAt)));
  // Pas dans un foyer actif de l'AMAP : pas bénévole, rien à changer.
  if (!member || member.exempt === exempt) return false;

  await tx
    .update(householdMember)
    .set({ dutyExempt: exempt })
    .where(eq(householdMember.id, member.id));
  await writeAuditLog(tx, ctx, {
    entityType: "household_member",
    entityId: member.id,
    action: exempt ? "duty_exempt" : "duty_unexempt",
    before: { dutyExempt: member.exempt },
    after: { dutyExempt: exempt },
  });

  const [upcoming] = await tx
    .select({ n: count() })
    .from(dutySlot)
    .innerJoin(distribution, eq(distribution.id, dutySlot.distributionId))
    .where(and(eq(dutySlot.userId, userId), gte(distribution.date, parisDay(now))));
  const followUp = exemptionFollowUp({
    wasExempt: member.exempt,
    isExempt: exempt,
    upcomingDuties: upcoming?.n ?? 0,
  });
  if (followUp === "add") {
    const [person] = await tx
      .select({ firstName: user.firstName, lastName: user.lastName })
      .from(user)
      .where(eq(user.id, userId));
    await addFollowUpTask(tx, ctx, {
      kind: "duty_exempt_with_duties",
      relatedId: userId,
      details: {
        name: `${person?.firstName ?? ""} ${person?.lastName ?? ""}`.trim(),
        count: upcoming?.n ?? 0,
      },
    });
  } else if (followUp === "drop") {
    await dropFollowUpTask(tx, ctx, { kind: "duty_exempt_with_duties", relatedId: userId });
  }
  return true;
}
