"use client";

import { useCallback, useState } from "react";

import { formSnapshot } from "./form-snapshot";

/**
 * Suivi des modifications d'un formulaire (ADR 0063, fiche #195) : `dirty` vaut vrai dès que les
 * valeurs affichées diffèrent de celles du dernier enregistrement (au départ, celles reçues du
 * serveur). Revenir à la valeur d'origine rend le formulaire « non modifié » : on compare les
 * valeurs, on ne compte pas les frappes.
 *
 * `unsaved` : les valeurs de départ ne sont qu'une proposition, rien n'est encore enregistré
 * (nouvelle adhésion aux dates proposées, période de réponse jamais enregistrée…). Le formulaire
 * est alors « modifié » d'emblée, jusqu'au premier enregistrement.
 *
 * Après un enregistrement réussi, appeler `markSaved(valeursEnvoyées)` : le bouton Enregistrer
 * redevient inactif. Passer les valeurs envoyées (et non les valeurs actuelles) garde le
 * formulaire « modifié » si la personne a continué à saisir pendant l'envoi.
 */
export function useUnsavedChanges<T>(
  values: T,
  { unsaved = false }: { unsaved?: boolean } = {},
): { dirty: boolean; markSaved: (saved: T) => void } {
  // null : rien d'enregistré pour l'instant.
  const [saved, setSaved] = useState<string | null>(() => (unsaved ? null : formSnapshot(values)));
  const markSaved = useCallback((next: T) => setSaved(formSnapshot(next)), []);
  return { dirty: saved === null || formSnapshot(values) !== saved, markSaved };
}
