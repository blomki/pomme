"use client";

import Box from "@mui/material/Box";
import Button, { buttonClasses, type ButtonProps } from "@mui/material/Button";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { visuallyHidden } from "../visually-hidden";

/**
 * Bouton « Enregistrer » de la convention « enregistrer à la demande » (ADR 0063, fiche #195).
 *
 * Inactif tant que rien n'a changé (`dirty` faux), pendant l'envoi (`pending`) ou quand le
 * formulaire ne peut pas partir (`blocked`, par exemple un champ obligatoire vide). Inactif ne
 * veut pas dire `disabled` : un bouton `disabled` sort de l'ordre de tabulation, le lecteur
 * d'écran ne le trouve plus, et le focus se perd quand on vient de cliquer dessus. On garde donc
 * un vrai bouton focalisable, marqué `aria-disabled`, qui a l'apparence d'un bouton désactivé et
 * ignore les clics. Sans modification, il est décrit par « Aucune modification à enregistrer ».
 *
 * Le clic ignoré annule aussi l'envoi du formulaire : Entrée dans un champ « clique » le bouton
 * d'envoi, et ce clic annulé n'envoie rien.
 */
export function SaveButton({
  dirty,
  pending = false,
  blocked = false,
  onClick,
  className,
  children,
  ...props
}: Omit<ButtonProps, "disabled"> & {
  /** Vrai quand des modifications attendent d'être enregistrées. */
  dirty: boolean;
  /** Enregistrement en cours. */
  pending?: boolean;
  /** Formulaire impossible à envoyer pour une autre raison (champ invalide…). */
  blocked?: boolean;
}) {
  const t = useTranslations("Common");
  const hintId = useId();
  const inactive = !dirty || pending || blocked;
  const describedBy = [props["aria-describedby"], !dirty ? hintId : null].filter(Boolean).join(" ");

  return (
    <>
      <Button
        {...props}
        aria-disabled={inactive || undefined}
        aria-describedby={describedBy || undefined}
        className={[className, inactive ? buttonClasses.disabled : null].filter(Boolean).join(" ")}
        onClick={(event) => {
          if (inactive) {
            event.preventDefault();
            return;
          }
          onClick?.(event);
        }}
      >
        {children}
      </Button>
      {!dirty && (
        <Box component="span" id={hintId} sx={visuallyHidden}>
          {t("nothingToSave")}
        </Box>
      )}
    </>
  );
}
