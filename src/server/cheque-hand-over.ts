import { gte } from "drizzle-orm";

import type { Transaction } from "@/db/client";
import { distribution } from "@/db/schema";
import { chequeHandOverDay, closingDay } from "@/domain/cheque-hand-over";

/**
 * Jour de remise des chèques d'une période de commande (ADR 0064), ou null s'il n'est pas
 * encore connu. Seule lecture des distributions pour cette date : l'accueil et la liste des
 * chèques de la famille, l'email de récapitulatif et les paiements du producteur l'appellent
 * tous, pour afficher partout la même date. La règle elle-même est dans le domaine.
 *
 * @param period mois commandé (« 2027-01 ») et instants de clôture de la période
 */
export async function chequeHandOverOn(
  tx: Transaction,
  period: { month: string; closesAt: Date; closedAt: Date | null },
): Promise<string | null> {
  const from = closingDay(period);
  // Seules les distributions à partir du jour de clôture peuvent convenir ; la RLS limite la
  // lecture à l'AMAP courante.
  const distributions = await tx
    .select({ date: distribution.date, isOpen: distribution.isOpen })
    .from(distribution)
    .where(gte(distribution.date, from));
  return chequeHandOverDay({ month: period.month.slice(0, 7), closingDay: from, distributions });
}
