import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { requireFamilyPage } from "@/server/auth/guards";
import { quarterLabel } from "@/server/duty-notices";
import { getMyAvailability } from "@/server/duty-plans";
import { getMyDuties } from "@/server/my-duties";
import { MyDuties } from "@/ui/family/MyDuties";

import { OrderState } from "../commande/OrderState";

type Props = { params: Promise<{ amap: string }> };

// [domaine]/<amap>/famille/permanences : « Mes permanences » (fiche #146, ADR 0052) : mes
// distributions de bénévole sur le trimestre en cours et le prochain, d'après les plannings
// envoyés, avec les autres bénévoles. Accès depuis la carte de l'accueil.
export default async function MyDutiesPage({ params }: Props) {
  const { amap: slug } = await params;
  const { ctx } = await requireFamilyPage(slug);
  const [duties, availability] = await withAmapContext(
    getDatabase(),
    ctx,
    async (tx, c) => [await getMyDuties(tx, c), await getMyAvailability(tx, c)] as const,
  );
  if (duties.status === "no_household") return <OrderState state="no_household" />;
  return (
    <MyDuties
      amapSlug={slug}
      place={duties.place}
      noPlan={duties.noPlan}
      quarters={duties.quarters.map((q) => ({ ...q, label: quarterLabel(q.quarterStart) }))}
      availability={
        availability.status === "ready" && availability.phase === "open"
          ? {
              quarter: quarterLabel(availability.quarterStart),
              deadlineOn: availability.deadlineOn,
              answered: availability.answeredOn !== null,
            }
          : null
      }
    />
  );
}
