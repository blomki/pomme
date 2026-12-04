"use client";

import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { normalizeProductName, parsePriceCents } from "@/domain/catalog";

export type ProductValues = { name: string; price: string };

/**
 * Modale d'un produit du catalogue (fiche #190) : nom avec son conditionnement et prix. Le prix
 * peut rester vide : le produit est alors affiché, mais pas proposé aux familles. Rien n'est
 * enregistré ici : la ligne change dans le brouillon, enregistré ensuite avec le catalogue.
 * Le nom et le prix sont contrôlés avant de fermer ; une erreur reste attachée à son champ.
 */
export function ProductDialog({
  open,
  initial,
  title,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: ProductValues;
  title: string;
  onClose: () => void;
  onSubmit: (values: ProductValues) => void;
}) {
  const t = useTranslations("Catalog.dialog");
  const id = useId();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<{ name?: boolean; price?: boolean }>({});

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // La modale est rendue hors de la page (portail), mais ses événements remontent l'arbre
    // React jusqu'au formulaire du catalogue : sans cela, valider ici enregistrerait aussi le
    // brouillon, avant même que la ligne ne change.
    event.stopPropagation();
    const name = normalizeProductName(values.name);
    const price = values.price.trim();
    const next = {
      name: name.length === 0 || name.length > 120,
      price: price !== "" && parsePriceCents(price) === null,
    };
    setErrors(next);
    if (next.name || next.price) return;
    onSubmit({ name, price });
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby={id} fullWidth maxWidth="sm">
      <form onSubmit={submit} noValidate>
        <DialogTitle id={id}>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label={t("name")}
              value={values.name}
              onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
              error={errors.name}
              helperText={errors.name ? t("nameError") : t("nameHelp")}
              required
              fullWidth
            />
            <TextField
              label={t("price")}
              value={values.price}
              onChange={(e) => setValues((v) => ({ ...v, price: e.target.value }))}
              error={errors.price}
              helperText={errors.price ? t("priceError") : t("priceHelp")}
              inputMode="decimal"
              sx={{ maxWidth: 240 }}
            />
            <Typography variant="bodySmall" sx={{ color: "text.secondary" }}>
              {t("note")}
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <Button type="submit" variant="contained">
            {t("confirm")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
