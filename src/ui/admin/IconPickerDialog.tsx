"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import type { IconSvg } from "@/server/icons";

import { SaveButton } from "../forms/SaveButton";
import { m3, SHAPE } from "../theme/create-theme";

/** Nombre de colonnes de la grille : sert aussi aux flèches haut et bas. */
const COLUMNS = 6;

/** Nom lisible d'une icône : « material-symbols:egg-alt » → « egg alt ». */
export const iconName = (id: string) => id.replace(/^[a-z-]+:/, "").replaceAll("-", " ");

/** Dessin d'une icône, décoratif, à la couleur du texte qui l'entoure. */
export function IconGlyph({ svg, size }: { svg: IconSvg; size: number }) {
  return (
    <Box
      component="svg"
      viewBox={svg.viewBox}
      aria-hidden
      focusable="false"
      sx={{ width: size, height: size, display: "block" }}
      dangerouslySetInnerHTML={{ __html: svg.body }}
    />
  );
}

/**
 * Choisir une icône (fiche #198) : recherche (mots anglais du jeu Material Symbols), grille de
 * résultats, aperçu, puis « Enregistrer ». La recherche passe par le serveur : le navigateur ne
 * charge jamais le jeu complet, et rien ne part vers un tiers.
 *
 * Clavier : la grille est un groupe de boutons radio (une seule icône choisie) ; Tab y entre sur
 * l'icône choisie, les flèches se déplacent (haut et bas d'une ligne) et choisissent, Entrée
 * enregistre. Chaque icône a pour nom accessible son nom dans le jeu.
 */
export function IconPickerDialog({
  title,
  current,
  search,
  onSave,
  onClose,
}: {
  title: string;
  current: IconSvg | null;
  search: (query: string) => Promise<IconSvg[] | null>;
  onSave: (icon: IconSvg) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("Admin.bannerImages.picker");
  const titleId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IconSvg[]>(current ? [current] : []);
  const [chosen, setChosen] = useState<IconSvg | null>(current);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  // Recherche après une courte pause de frappe : pas une requête par touche.
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void search(trimmed).then((found) => {
        if (cancelled) return;
        const list = found ?? [];
        setResults(list);
        setStatus(list.length === 0 ? t("none") : t("count", { count: list.length }));
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, search, t]);

  const move = (index: number) => {
    const next = Math.max(0, Math.min(results.length - 1, index));
    const icon = results[next];
    if (!icon) return;
    setChosen(icon);
    buttons.current[next]?.focus();
  };
  const chosenIndex = results.findIndex((r) => r.id === chosen?.id);
  // Rien à enregistrer tant que l'icône choisie est l'icône actuelle (ADR 0063).
  const dirty = chosen !== null && chosen.id !== current?.id;

  const save = async (icon = chosen) => {
    if (!icon || icon.id === current?.id || pending) return;
    setPending(true);
    const ok = await onSave(icon);
    setPending(false);
    if (!ok) setStatus(t("error"));
  };

  return (
    <Dialog open onClose={onClose} aria-labelledby={titleId} fullWidth maxWidth="sm">
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <TextField
          label={t("search")}
          helperText={t("searchHelp")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          fullWidth
          sx={{ mt: 1, mb: 2 }}
        />
        <Typography role="status" aria-live="polite" variant="bodySmall" sx={{ mb: 1 }}>
          {status}
        </Typography>
        {results.length > 0 && (
          <Box
            role="radiogroup"
            aria-label={t("results")}
            sx={{ display: "grid", gridTemplateColumns: `repeat(${COLUMNS}, 1fr)`, gap: 1 }}
          >
            {results.map((icon, index) => {
              const selected = icon.id === chosen?.id;
              return (
                <Box
                  key={icon.id}
                  component="button"
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={iconName(icon.id)}
                  title={iconName(icon.id)}
                  // Une seule icône joignable par Tab : la choisie, sinon la première.
                  tabIndex={selected || (chosenIndex === -1 && index === 0) ? 0 : -1}
                  ref={(el: HTMLButtonElement | null) => {
                    buttons.current[index] = el;
                  }}
                  onClick={() => setChosen(icon)}
                  onKeyDown={(event: React.KeyboardEvent) => {
                    const moves: Record<string, number> = {
                      ArrowRight: 1,
                      ArrowLeft: -1,
                      ArrowDown: COLUMNS,
                      ArrowUp: -COLUMNS,
                    };
                    if (event.key in moves) {
                      event.preventDefault();
                      move(index + moves[event.key]!);
                    } else if (event.key === "Enter") {
                      event.preventDefault();
                      setChosen(icon);
                      void save(icon);
                    }
                  }}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    aspectRatio: "1",
                    border: 2,
                    borderColor: selected ? m3("primary") : "transparent",
                    borderRadius: SHAPE.small,
                    bgcolor: selected ? m3("primaryContainer") : m3("surfaceContainerLow"),
                    color: selected ? m3("onPrimaryContainer") : m3("onSurface"),
                    cursor: "pointer",
                    "&:focus-visible": {
                      outline: 3,
                      outlineColor: m3("primary"),
                      outlineOffset: 2,
                    },
                  }}
                >
                  <IconGlyph svg={icon} size={28} />
                </Box>
              );
            })}
          </Box>
        )}
        {chosen && (
          <Stack direction="row" spacing={2} sx={{ alignItems: "center", mt: 3 }}>
            <Box
              sx={{
                p: 1,
                borderRadius: SHAPE.medium,
                bgcolor: m3("surface"),
                color: m3("primary"),
                border: 1,
                borderColor: m3("outlineVariant"),
              }}
            >
              <IconGlyph svg={chosen} size={72} />
            </Box>
            <Typography>{t("preview", { name: iconName(chosen.id) })}</Typography>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose}>{t("cancel")}</Button>
        <SaveButton variant="contained" onClick={() => void save()} dirty={dirty} pending={pending}>
          {t("save")}
        </SaveButton>
      </DialogActions>
    </Dialog>
  );
}
