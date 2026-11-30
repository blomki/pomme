import { notFound } from "next/navigation";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { householdTabFromSlug, householdTabs } from "@/domain/household-tabs";
import { defaultMembershipDays } from "@/domain/memberships";
import { parisDay } from "@/domain/order-periods";
import { requireAmapAdminPage } from "@/server/auth/guards";
import { getHousehold } from "@/server/households";
import { listRoleProducers } from "@/server/member-roles";
import { listMemberships, membershipStates } from "@/server/memberships";
import { getHouseholdOrderOverview } from "@/server/order-corrections";
import { HouseholdDetail } from "@/ui/admin/HouseholdDetail";
import { HouseholdMembers } from "@/ui/admin/HouseholdMembers";
import { HouseholdOrderSection } from "@/ui/admin/HouseholdOrderSection";
import { HouseholdPrivacy } from "@/ui/admin/HouseholdPrivacy";
import { MembershipsSection } from "@/ui/admin/MembershipsSection";

type Props = {
  params: Promise<{ amap: string; id: string }>;
  searchParams: Promise<{ onglet?: string }>;
};

// [domaine]/<amap>/admin/foyers/<id>?onglet=membres|adhesion|commande|donnees : fiche d'un foyer,
// en onglets (ADR 0051). Seules les données de l'onglet affiché sont lues.
export default async function HouseholdPage({ params, searchParams }: Props) {
  const { amap: slug, id } = await params;
  const { onglet } = await searchParams;
  const { ctx } = await requireAmapAdminPage(slug);
  const data = await withAmapContext(getDatabase(), ctx, async (tx, c) => {
    const household = await getHousehold(tx, c, id);
    if (!household) return null;
    const tabs = householdTabs({
      archived: household.archivedAt !== null,
      anonymized: household.anonymizedAt !== null,
    });
    const tab = householdTabFromSlug(onglet, tabs);
    switch (tab) {
      case "members":
        // Fenêtre « Rôles » : une case « Référent » par producteur actif (fiche #138).
        return { household, tabs, tab, roleProducers: await listRoleProducers(tx, c) } as const;
      case "membership":
        return {
          household,
          tabs,
          tab,
          memberships: await listMemberships(tx, c, id),
          state: (await membershipStates(tx, c, [id])).get(id)!,
        } as const;
      case "order":
        // Commande du mois, à corriger au besoin (story D7).
        return {
          household,
          tabs,
          tab,
          orders: await getHouseholdOrderOverview(tx, c, id),
        } as const;
      case "privacy":
        return { household, tabs, tab } as const;
    }
  });
  if (!data) notFound();
  const { household, tabs, tab } = data;
  return (
    <HouseholdDetail amapSlug={slug} household={household} tab={tab} tabs={tabs}>
      {data.tab === "members" && (
        <HouseholdMembers
          amapSlug={slug}
          household={household}
          roleProducers={data.roleProducers}
        />
      )}
      {data.tab === "membership" && (
        // Archivé : ses adhésions restent lisibles, sans modification.
        <MembershipsSection
          amapSlug={slug}
          householdId={id}
          memberships={data.memberships}
          state={data.state}
          proposal={defaultMembershipDays(data.memberships, parisDay(new Date()))}
          readOnly={household.archivedAt !== null}
        />
      )}
      {data.tab === "order" && (
        <HouseholdOrderSection amapSlug={slug} householdId={id} overview={data.orders} />
      )}
      {data.tab === "privacy" && <HouseholdPrivacy amapSlug={slug} household={household} />}
    </HouseholdDetail>
  );
}
