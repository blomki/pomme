"use client";

import Close from "@mui/icons-material/Close";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useId, useRef, useState } from "react";

import { matchesSearch } from "@/domain/search";

import { m3, SHAPE } from "../theme/create-theme";
import { visuallyHidden } from "../visually-hidden";

export type ChipOption = { id: string; label: string };

/**
 * Choisir plusieurs éléments par recherche, montrés en puces (fiches #192 et #197) : un champ
 * avec auto-complétion (sans tenir compte des majuscules ni des accents), puis une puce
 * d'entrée Material Design 3 par élément choisi, sous le champ.
 *
 * Accessibilité :
 * - le champ a une étiquette visible ; flèches et Entrée dans les suggestions (Autocomplete) ;
 * - la croix de chaque puce est un vrai bouton, joignable par Tab, avec un nom (« Retirer … ») ;
 *   Suppr et Retour arrière sur ce bouton retirent aussi la puce. La puce elle-même n'est pas
 *   un bouton : pas d'élément interactif dans un autre ;
 * - chaque ajout et chaque retrait est annoncé (zone `role="status"`) ; après un retrait, le
 *   focus revient au champ.
 * Rien n'est enregistré ici : le parent garde la liste et l'enregistre à la demande.
 */
export function ChipPicker({
  label,
  helperText,
  noOptionsText,
  listLabel,
  options,
  selected,
  onChange,
  removeLabel,
  addedMessage,
  removedMessage,
}: {
  label: string;
  helperText?: string;
  noOptionsText: string;
  /** Nom de la liste des puces (lecteurs d'écran). */
  listLabel: string;
  options: ChipOption[];
  /** Identifiants choisis, dans l'ordre d'affichage. */
  selected: string[];
  onChange: (ids: string[]) => void;
  removeLabel: (label: string) => string;
  addedMessage: (label: string) => string;
  removedMessage: (label: string) => string;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState("");
  const [announce, setAnnounce] = useState("");
  const chosen = selected.flatMap((sid) => options.find((o) => o.id === sid) ?? []);
  const available = options.filter((o) => !selected.includes(o.id));

  const add = (option: ChipOption) => {
    onChange([...selected, option.id]);
    setAnnounce(addedMessage(option.label));
    setInput("");
  };
  const remove = (option: ChipOption) => {
    onChange(selected.filter((sid) => sid !== option.id));
    setAnnounce(removedMessage(option.label));
    inputRef.current?.focus();
  };

  return (
    <Box>
      <Autocomplete
        id={id}
        options={available}
        value={null}
        inputValue={input}
        onInputChange={(_, value, reason) => {
          // Après un choix, le champ se vide (le nom est désormais une puce).
          if (reason !== "reset") setInput(value);
        }}
        onChange={(_, option) => {
          if (option) add(option);
        }}
        getOptionLabel={(o) => o.label}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        filterOptions={(list, state) =>
          list.filter((o) => matchesSearch(o.label, state.inputValue))
        }
        noOptionsText={noOptionsText}
        renderInput={(params) => (
          <TextField {...params} label={label} helperText={helperText} inputRef={inputRef} />
        )}
      />
      {chosen.length > 0 && (
        <Box
          component="ul"
          aria-label={listLabel}
          sx={{ listStyle: "none", m: 0, mt: 1.5, p: 0, display: "flex", flexWrap: "wrap", gap: 1 }}
        >
          {chosen.map((option) => (
            <Box
              component="li"
              key={option.id}
              // Puce d'entrée M3 : contour, coins de 8 px, croix à droite.
              sx={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: 32,
                pl: 1.5,
                pr: 0.25,
                border: 1,
                borderColor: m3("outline"),
                borderRadius: SHAPE.small,
                color: m3("onSurfaceVariant"),
              }}
            >
              <Typography component="span" variant="labelLarge">
                {option.label}
              </Typography>
              <IconButton
                size="small"
                aria-label={removeLabel(option.label)}
                onClick={() => remove(option)}
                onKeyDown={(event) => {
                  if (event.key === "Delete" || event.key === "Backspace") {
                    event.preventDefault();
                    remove(option);
                  }
                }}
                sx={{ ml: 0.25 }}
              >
                <Close fontSize="small" />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}
      <Box role="status" aria-live="polite" sx={visuallyHidden}>
        {announce}
      </Box>
    </Box>
  );
}
