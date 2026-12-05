"use client";

import ArrowBack from "@mui/icons-material/ArrowBack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormHelperText from "@mui/material/FormHelperText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRef, useState } from "react";

import type { AmapProducerDetail, ReferentCandidate, ReferentView } from "@/server/producers";
import { setProducerReferentsAction, updateProducerAction } from "@/server/producers-actions";
import { PageBanner } from "@/ui/layout/PageBanner";

import { useSnackbar } from "../feedback/SnackbarProvider";
import { ChipPicker } from "../forms/ChipPicker";
import { SaveButton } from "../forms/SaveButton";
import { useUnsavedChanges } from "../forms/useUnsavedChanges";

import { ProducerAccessSection } from "./ProducerAccessSection";
import { ProducerArchiveSection } from "./ProducerArchiveSection";
import { ProducerFields, type ProducerFormValues } from "./ProducerFields";
import { ProducerPhotoSection } from "./ProducerPhotoSection";

const fullName = (r: ReferentView) => `${r.firstName} ${r.lastName}`.trim();

/** Fiche d'un producteur côté admin : fiche commune, réglages dans l'AMAP, référents. */
export function ProducerDetail({
  amapSlug,
  producer,
  candidates,
  photoEnabled,
}: {
  amapSlug: string;
  producer: AmapProducerDetail;
  /** Personnes qui ont le rôle référent dans l'AMAP. */
  candidates: ReferentCandidate[];
  /** Stockage des fichiers configuré : envoi de la photo possible (fiche S11). */
  photoEnabled: boolean;
}) {
  const t = useTranslations("Admin.producerForm");
  const tp = useTranslations("Admin.producers");
  const tb = useTranslations("Banners");
  const showSnackbar = useSnackbar();

  const [values, setValues] = useState<ProducerFormValues>({
    name: producer.name,
    category: producer.category,
    shortDescription: producer.shortDescription,
    description: producer.description,
    phone: producer.phone ?? "",
    email: producer.email ?? "",
    checkPayee: producer.checkPayee,
    distanceKm: producer.distanceKm === null ? "" : String(producer.distanceKm),
  });
  const [active, setActive] = useState(producer.active);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const { dirty, markSaved } = useUnsavedChanges({ values, active });

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dirty || pending) return;
    setPending(true);
    const sent = { values, active };
    const result = await updateProducerAction(amapSlug, {
      amapProducerId: producer.id,
      ...values,
      active,
    });
    setPending(false);
    if (result.status === "saved") {
      markSaved(sent);
      setInvalid([]);
      setProblem(null);
      showSnackbar({ message: t("saved", { name: values.name.trim() }) });
      return;
    }
    setInvalid(result.status === "invalid" ? result.fields : []);
    setProblem(
      result.status === "invalid"
        ? t("errors.summary")
        : result.status === "forbidden" || result.status === "not_found"
          ? t(`errors.${result.status}`)
          : t("errors.error"),
    );
    requestAnimationFrame(() => summaryRef.current?.focus());
  };

  return (
    <>
      <Button
        component={Link}
        href={`/${amapSlug}/admin/producteurs`}
        nativeButton={false}
        startIcon={<ArrowBack />}
        sx={{ mb: 2 }}
      >
        {tp("back")}
      </Button>
      <PageBanner title={producer.name}>{tb("producerDetail")}</PageBanner>

      <Stack spacing={6} sx={{ maxWidth: 720 }}>
        <Box component="form" onSubmit={(e) => void save(e)} noValidate>
          <Box ref={summaryRef} tabIndex={-1} sx={{ mb: problem ? 2 : 0 }}>
            {problem && <Alert severity="error">{problem}</Alert>}
          </Box>
          <ProducerFields values={values} onChange={setValues} invalid={invalid} />
          <Box sx={{ mt: 1 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  slotProps={{ input: { "aria-describedby": "active-help" } }}
                />
              }
              label={t("active")}
            />
            <FormHelperText id="active-help" sx={{ mt: -0.5, ml: 4 }}>
              {t("activeHelp")}
            </FormHelperText>
          </Box>
          <SaveButton
            type="submit"
            variant="contained"
            dirty={dirty}
            pending={pending}
            sx={{ mt: 3 }}
          >
            {t("save")}
          </SaveButton>
        </Box>

        <ProducerPhotoSection amapSlug={amapSlug} producer={producer} enabled={photoEnabled} />

        <ReferentsForm amapSlug={amapSlug} producer={producer} candidates={candidates} />

        <ProducerAccessSection amapSlug={amapSlug} producer={producer} />

        <ProducerArchiveSection amapSlug={amapSlug} producer={producer} />
      </Stack>
    </>
  );
}

/**
 * Référents du producteur (fiche #192) : recherche parmi les personnes qui ont le rôle référent,
 * puis une puce par référent choisi, sa croix le retire. Foyer entre parenthèses, pour
 * distinguer deux homonymes. Rien n'est enregistré avant « Enregistrer les référents ».
 */
function ReferentsForm({
  amapSlug,
  producer,
  candidates,
}: {
  amapSlug: string;
  producer: AmapProducerDetail;
  candidates: ReferentCandidate[];
}) {
  const t = useTranslations("Admin.producerForm");
  const tp = useTranslations("Admin.producers");
  const options = candidates.map((c) => ({
    id: c.userId,
    label: c.householdName ? `${fullName(c)} (${c.householdName})` : fullName(c),
  }));
  const showSnackbar = useSnackbar();
  const [selected, setSelected] = useState<string[]>(producer.referents.map((r) => r.userId));
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // L'ordre des puces ne compte pas : un ensemble.
  const { dirty, markSaved } = useUnsavedChanges(new Set(selected));

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dirty || pending) return;
    setPending(true);
    const sent = selected;
    const result = await setProducerReferentsAction(amapSlug, {
      amapProducerId: producer.id,
      userIds: sent,
    });
    setPending(false);
    if (result.status === "saved") {
      markSaved(new Set(sent));
      setProblem(null);
      showSnackbar({ message: t("referentsSaved", { name: producer.name }) });
      return;
    }
    setProblem(
      result.status === "not_referent"
        ? t("notReferent")
        : result.status === "forbidden"
          ? t("errors.forbidden")
          : t("errors.error"),
    );
  };

  return (
    <Box
      component="form"
      onSubmit={(e) => void save(e)}
      noValidate
      aria-labelledby="referents-title"
    >
      <Typography id="referents-title" variant="h2" sx={{ mb: 1 }}>
        {t("referentsTitle")}
      </Typography>
      {candidates.length === 0 ? (
        <Typography>{t("noCandidates")}</Typography>
      ) : (
        <>
          <Typography sx={{ mb: 2 }}>{t("referentsIntro")}</Typography>
          <ChipPicker
            label={t("referentsSearch")}
            helperText={t("referentsSearchHelp")}
            noOptionsText={t("referentsNoMatch")}
            listLabel={t("referentsChosen")}
            options={options}
            selected={selected}
            onChange={setSelected}
            removeLabel={(name) => t("referentRemove", { name })}
            addedMessage={(name) => t("referentAdded", { name })}
            removedMessage={(name) => t("referentRemoved", { name })}
          />
          {selected.length === 0 && producer.active && (
            <Typography variant="bodySmall" sx={{ color: "error.main", mt: 1 }}>
              {tp("noReferentHelp")}
            </Typography>
          )}
          <div role="status" aria-live="polite">
            {problem && (
              <Alert severity="error" sx={{ mt: 1 }}>
                {problem}
              </Alert>
            )}
          </div>
          <SaveButton
            type="submit"
            variant="contained"
            dirty={dirty}
            pending={pending}
            sx={{ mt: 2 }}
          >
            {t("saveReferents")}
          </SaveButton>
        </>
      )}
    </Box>
  );
}
