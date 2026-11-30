"use client";

import ArrowBack from "@mui/icons-material/ArrowBack";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { type ReactNode } from "react";
import type { HouseholdView } from "@/server/households";
import { setHouseholdArchivedAction } from "@/server/households-actions";
import { useSnackbar } from "../feedback/SnackbarProvider";
import { PageBanner } from "../layout/PageBanner";
import type { HouseholdTab } from "@/domain/household-tabs";
import { HouseholdDetailTabs } from "./HouseholdDetailTabs";

/**
 * Fiche d'un foyer (story A2) : en-tête commun (retour, nom, archiver ou restaurer), puis des
 * onglets-liens, chacun avec son adresse (?onglet=…) : Membres, Adhésion, Commande du mois,
 * Données personnelles (ADR 0051). La page ne lit que les données de l'onglet affiché.
 */
export function HouseholdDetail({
  amapSlug,
  household,
  tab,
  tabs,
  children,
}: {
  amapSlug: string;
  household: HouseholdView;
  tab: HouseholdTab;
  /** Onglets proposés pour ce foyer (selon qu'il est archivé ou anonymisé). */
  tabs: readonly HouseholdTab[];
  /** Contenu de l'onglet affiché. */
  children: ReactNode;
}) {
  const t = useTranslations("Admin.household");
  const tl = useTranslations("Admin.households");
  const tb = useTranslations("Banners");
  const showSnackbar = useSnackbar();
  const archived = household.archivedAt !== null;
  const anonymized = household.anonymizedAt !== null;
  const ref = { amap: amapSlug, householdId: household.id };

  const setArchived = async (value: boolean) => {
    const result = await setHouseholdArchivedAction({ ...ref, archived: value });
    if (result.status === "archived") {
      showSnackbar({
        message: t("archived", { name: household.name }),
        onUndo: () => void setArchived(false),
      });
    } else if (result.status === "restored") {
      showSnackbar({ message: t("restored", { name: household.name }) });
    } else if (result.status === "name_taken") {
      showSnackbar({ message: t("restoreNameTaken") });
    } else if (result.status === "member_taken") {
      showSnackbar({ message: t("restoreMemberTaken") });
    } else {
      showSnackbar({
        message: result.status === "forbidden" ? t("forbidden") : t("error"),
        severity: "error",
      });
    }
  };

  return (
    <>
      <Button
        component={Link}
        href={`/${amapSlug}/admin/foyers${archived ? "?archives=1" : ""}`}
        nativeButton={false}
        startIcon={<ArrowBack />}
        sx={{ mb: 2 }}
      >
        {tl("back")}
      </Button>
      <PageBanner title={household.name}>{tb("householdDetail")}</PageBanner>
      <Stack
        direction="row"
        spacing={2}
        sx={{ mb: 2, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}
      >
        {anonymized ? null : archived ? (
          <Button variant="contained" onClick={() => void setArchived(false)}>
            {t("restore")}
          </Button>
        ) : (
          <Button variant="outlined" color="error" onClick={() => void setArchived(true)}>
            {t("archive")}
          </Button>
        )}
      </Stack>
      {archived && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {anonymized ? t("anonymizedNotice") : t("archivedNotice")}
        </Alert>
      )}

      <HouseholdDetailTabs
        amapSlug={amapSlug}
        householdId={household.id}
        current={tab}
        tabs={tabs}
      />
      {children}
    </>
  );
}
