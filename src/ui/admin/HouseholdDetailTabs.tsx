"use client";

import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { HOUSEHOLD_TAB_SLUGS, type HouseholdTab } from "@/domain/household-tabs";

/**
 * Onglets de la fiche d'un foyer (ADR 0051), sur le modèle de `HouseholdTabs` : des liens, chacun
 * avec son adresse, pour qu'un onglet se partage, se garde en favori et revienne avec « Retour ».
 */
export function HouseholdDetailTabs({
  amapSlug,
  householdId,
  current,
  tabs,
}: {
  amapSlug: string;
  householdId: string;
  current: HouseholdTab;
  tabs: readonly HouseholdTab[];
}) {
  const t = useTranslations("Admin.household.tabs");
  const base = `/${amapSlug}/admin/foyers/${householdId}`;
  return (
    <Tabs
      value={current}
      aria-label={t("label")}
      variant="scrollable"
      allowScrollButtonsMobile
      sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
    >
      {tabs.map((tab) => (
        <Tab
          key={tab}
          value={tab}
          label={t(tab)}
          component={Link}
          href={tab === "members" ? base : `${base}?onglet=${HOUSEHOLD_TAB_SLUGS[tab]}`}
        />
      ))}
    </Tabs>
  );
}
