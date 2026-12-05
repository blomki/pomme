"use client";

import EditOutlined from "@mui/icons-material/EditOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import MuiLink from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { formatPhone } from "@/domain/phone";
import type { ProducerProduct } from "@/server/catalogs";
import type { MyProducer } from "@/server/producers";
import { updateMyProducerAction } from "@/server/producers-actions";

import { ProducerFields, type ProducerFormValues } from "../admin/ProducerFields";
import { ProducerPhotoSection } from "../admin/ProducerPhotoSection";
import { useSnackbar } from "../feedback/SnackbarProvider";
import { SaveButton } from "../forms/SaveButton";
import { useUnsavedChanges } from "../forms/useUnsavedChanges";

import { ProducerProducts } from "./ProducerProducts";

/** Carte de la fiche : 400 px de base, qui grandit pour remplir sa ligne (fiche #191). */
const cardSx = { p: 3, flex: "1 1 400px", minWidth: 0 } as const;

/**
 * « Mes producteurs » (écran R5) : un onglet par producteur suivi. Ses coordonnées, l'ordre de
 * ses chèques et sa photo, en cartes ; puis tous ses produits dans l'AMAP (fiche #191), avec le
 * lien vers le catalogue du mois. Le référent modifie les coordonnées dans une modale.
 */
export function MyProducers({
  amapSlug,
  producers,
  products,
  photoEnabled,
}: {
  amapSlug: string;
  producers: MyProducer[];
  /** Produits de chaque producteur dans l'AMAP, par identifiant du lien producteur–AMAP. */
  products: Record<string, ProducerProduct[]>;
  /** Stockage des fichiers configuré : envoi de la photo possible (fiche S11). */
  photoEnabled: boolean;
}) {
  const t = useTranslations("Referent.producers");
  const [current, setCurrent] = useState(0);
  const [editing, setEditing] = useState<MyProducer | null>(null);
  const producer = producers[current] ?? producers[0];
  if (!producer) return null;

  return (
    <>
      <Tabs
        value={current}
        onChange={(_, index: number) => setCurrent(index)}
        aria-label={t("tabs")}
        variant="scrollable"
        // Les flèches ouvrent aussitôt l'onglet atteint : les panneaux sont déjà chargés.
        selectionFollowsFocus
        sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
      >
        {producers.map((p, index) => (
          <Tab
            key={p.id}
            label={p.name}
            id={`producer-tab-${index}`}
            aria-controls={`producer-panel-${index}`}
          />
        ))}
      </Tabs>

      <Box
        role="tabpanel"
        id={`producer-panel-${current}`}
        aria-labelledby={`producer-tab-${current}`}
        // minmax(0, 1fr) : la colonne ne s'élargit pas au tableau des produits (320 px, WCAG
        // 1.4.10) ; le tableau défile alors dans son cadre.
        sx={{ display: "grid", gap: 3, gridTemplateColumns: "minmax(0, 1fr)" }}
      >
        <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
          <Button
            startIcon={<EditOutlined />}
            onClick={() => setEditing(producer)}
            aria-label={t("editOf", { name: producer.name })}
          >
            {t("edit")}
          </Button>
        </Stack>
        {/* Cartes de 400 px (fiche #191) : côte à côte tant que la largeur le permet, sinon
            empilées ; flex-grow : une carte seule sur sa ligne en prend toute la largeur.
            minWidth 0 : à 320 px, une carte rétrécit plutôt que de faire défiler la page. */}
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "stretch" }}>
          <Paper variant="outlined" component="section" aria-labelledby="contact-title" sx={cardSx}>
            <Typography id="contact-title" variant="titleLarge" component="h2" sx={{ mb: 1.5 }}>
              {t("contact")}
            </Typography>
            <Stack spacing={0.5}>
              <Typography sx={{ fontWeight: 700 }}>{producer.name}</Typography>
              {producer.category && <Typography>{producer.category}</Typography>}
              {producer.phone ? (
                <MuiLink href={`tel:${producer.phone}`}>{formatPhone(producer.phone)}</MuiLink>
              ) : (
                <Typography sx={{ color: "text.secondary" }}>{t("noPhone")}</Typography>
              )}
              {producer.email ? (
                <MuiLink href={`mailto:${producer.email}`}>{producer.email}</MuiLink>
              ) : (
                <Typography sx={{ color: "text.secondary" }}>{t("noEmail")}</Typography>
              )}
            </Stack>
          </Paper>
          <Paper variant="outlined" component="section" aria-labelledby="cheques-title" sx={cardSx}>
            <Typography id="cheques-title" variant="titleLarge" component="h2" sx={{ mb: 1.5 }}>
              {t("cheques")}
            </Typography>
            <Stack spacing={0.5}>
              <Typography variant="bodySmall" sx={{ color: "text.secondary" }}>
                {t("payee")}
              </Typography>
              <Typography sx={{ fontWeight: 700 }}>
                {producer.checkPayee || t("noPayee")}
              </Typography>
              {producer.distanceKm !== null && (
                <Typography>{t("distance", { km: producer.distanceKm })}</Typography>
              )}
            </Stack>
          </Paper>
          <Paper variant="outlined" sx={cardSx}>
            <ProducerPhotoSection amapSlug={amapSlug} producer={producer} enabled={photoEnabled} />
          </Paper>
        </Box>
        <ProducerProducts
          amapSlug={amapSlug}
          producer={producer}
          products={products[producer.id] ?? []}
        />
      </Box>

      {editing && (
        <EditProducerDialog
          key={editing.id}
          amapSlug={amapSlug}
          producer={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function EditProducerDialog({
  amapSlug,
  producer,
  onClose,
}: {
  amapSlug: string;
  producer: MyProducer;
  onClose: () => void;
}) {
  const t = useTranslations("Referent.producers");
  const tf = useTranslations("Admin.producerForm");
  const showSnackbar = useSnackbar();
  const [values, setValues] = useState<ProducerFormValues>({
    name: producer.name,
    category: producer.category,
    shortDescription: producer.shortDescription,
    description: producer.description,
    phone: producer.phone ?? "",
    email: producer.email ?? "",
    checkPayee: producer.checkPayee,
    distanceKm: "",
  });
  const [invalid, setInvalid] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { dirty } = useUnsavedChanges(values);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dirty || pending) return;
    setPending(true);
    // La distance n'est pas envoyée : seul l'admin la règle.
    const result = await updateMyProducerAction(amapSlug, {
      amapProducerId: producer.id,
      name: values.name,
      category: values.category,
      shortDescription: values.shortDescription,
      description: values.description,
      phone: values.phone,
      email: values.email,
      checkPayee: values.checkPayee,
    });
    setPending(false);
    if (result.status === "saved") {
      showSnackbar({ message: t("saved", { name: values.name.trim() }) });
      onClose();
      return;
    }
    setInvalid(result.status === "invalid" ? result.fields : []);
    setProblem(
      result.status === "invalid"
        ? tf("errors.summary")
        : result.status === "forbidden"
          ? tf("errors.forbidden")
          : tf("errors.error"),
    );
  };

  return (
    <Dialog open onClose={onClose} aria-labelledby="edit-producer-title" fullWidth maxWidth="md">
      <form onSubmit={(e) => void save(e)} noValidate>
        <DialogTitle id="edit-producer-title">
          {t("dialogTitle", { name: producer.name })}
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>{t("dialogIntro")}</DialogContentText>
          {problem && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {problem}
            </Alert>
          )}
          <ProducerFields
            values={values}
            onChange={setValues}
            invalid={invalid}
            withDistance={false}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <SaveButton type="submit" variant="contained" dirty={dirty} pending={pending}>
            {t("save")}
          </SaveButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}
