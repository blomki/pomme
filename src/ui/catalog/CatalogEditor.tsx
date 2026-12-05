"use client";

import Add from "@mui/icons-material/Add";
import EditOutlined from "@mui/icons-material/EditOutlined";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { availabilityForWeeks, formatEuros, parsePriceCents, priceInput } from "@/domain/catalog";
import { formatDate } from "@/i18n/dates";
import type { CatalogDistribution, CatalogDraft, LineError } from "@/server/catalogs";
import { publishCatalogAction, saveCatalogDraftAction } from "@/server/catalogs-actions";

import { useSnackbar } from "../feedback/SnackbarProvider";
import { SaveButton } from "../forms/SaveButton";
import { useUnsavedChanges } from "../forms/useUnsavedChanges";
import { visuallyHidden } from "../visually-hidden";

import { ProductDialog, type ProductValues } from "./ProductDialog";

type Line = {
  key: string;
  itemId?: string;
  /** Fiche produit (absente : produit ajouté ici, pas encore enregistré). */
  productId?: string;
  name: string;
  /** Saisie telle quelle ; vide : pas de prix, produit affiché mais non proposé (fiche #190). */
  price: string;
  available: string[];
  removed: boolean;
  archived: boolean;
};

const day = (date: string, pattern: string) => formatDate(`${date}T12:00:00Z`, pattern);

/** Le produit a un prix valable : il peut être proposé (semaines cochables). */
const hasPrice = (line: Line) => parsePriceCents(line.price) !== null;

/** Prix affiché : en euros, ou la saisie telle quelle si elle n'est pas encore valable. */
function PriceText({ line }: { line: Line }) {
  const t = useTranslations("Catalog");
  if (line.price.trim() === "") {
    return <Chip size="small" variant="outlined" label={t("noPrice")} title={t("noPriceHelp")} />;
  }
  const cents = parsePriceCents(line.price);
  return <span>{cents === null ? line.price : formatEuros(cents)}</span>;
}

/** Ce dont chaque disposition a besoin pour afficher et modifier les produits du catalogue. */
type LinesProps = {
  lines: Line[];
  active: Line[];
  distributions: CatalogDistribution[];
  toggle: (line: Line, distributionId: string, checked: boolean) => void;
  remove: (line: Line) => void;
  edit: (line: Line) => void;
  errorOf: (line: Line, field: LineError["field"]) => boolean;
  /** Consultation seulement : cases figées, ni crayon ni « Retirer ». */
  readOnly: boolean;
};

/**
 * Brouillon du catalogue d'un mois pour un producteur dans une AMAP (story C2) : un produit par
 * ligne (nom avec son conditionnement, prix, une case par semaine), produits retirés, produits
 * archivés, ajout d'un produit. Tout est enregistré d'un coup (« Enregistrer le brouillon »).
 *
 * Deux dispositions, mêmes règles : `table` pour le référent sur ordinateur (écran R6), `cards`
 * pour le producteur sur téléphone (écran P2, une carte par produit).
 *
 * Story C3 : « Publier pour [mois] » (enregistre puis publie), lecture seule pour un mois passé
 * ou des commandes clôturées. Le parent remonte ce composant (`key`) quand le statut change,
 * pour repartir du catalogue enregistré.
 *
 * Fiche #163 : « Reprendre les disponibilités de [mois précédent] » coche les mêmes numéros de
 * semaine, avec « Annuler ».
 *
 * Fiche #190 (ADR 0059) : tous les produits du producteur sont affichés, même jamais mis au
 * catalogue (un produit sans prix est affiché mais pas proposé, ses semaines restent
 * décochées). Nom et prix ne se modifient que par le crayon de la ligne, dans une modale.
 * Retirer vaut pour ce mois et les suivants ; un produit retiré peut être archivé (liste
 * repliée « Produits archivés »), d'où on le remet en ligne sans semaine cochée.
 */
export function CatalogEditor({
  amapSlug,
  amapProducerId,
  draft,
  monthLabel,
  layout,
}: {
  amapSlug: string;
  amapProducerId: string;
  draft: CatalogDraft;
  monthLabel: string;
  layout: "table" | "cards";
}) {
  const t = useTranslations("Catalog");
  const showSnackbar = useSnackbar();
  const archivedId = useId();
  const openIds = draft.distributions.filter((d) => d.isOpen).map((d) => d.id);
  const [lines, setLines] = useState<Line[]>(
    draft.lines.map((l) => ({
      key: l.itemId ?? `produit-${l.productId}`,
      itemId: l.itemId ?? undefined,
      productId: l.productId,
      name: l.name,
      price: l.priceCents === null ? "" : priceInput(l.priceCents),
      available: l.available,
      removed: l.removed,
      archived: l.archived,
    })),
  );
  // Modale ouverte : sur une ligne (sa clé), ou pour un nouveau produit (« new »).
  const [dialog, setDialog] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [errors, setErrors] = useState<LineError[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const nextKey = useRef(0);
  // Mois précédent en toutes lettres (« novembre »), pour la reprise des disponibilités.
  const previousLabel = draft.previous
    ? formatDate(`${draft.previous.month}-01T12:00:00Z`, "MMMM")
    : "";
  const summaryRef = useRef<HTMLDivElement>(null);
  // Catalogue jamais enregistré pour ce mois : les produits affichés ne sont qu'une proposition.
  // Semaines en ensemble : décocher puis recocher une case ne change rien.
  const comparable = (all: Line[]) => all.map((l) => ({ ...l, available: new Set(l.available) }));
  const { dirty, markSaved } = useUnsavedChanges(comparable(lines), {
    unsaved: draft.status === null,
  });

  const update = (key: string, change: Partial<Line>) =>
    setLines((current) => current.map((l) => (l.key === key ? { ...l, ...change } : l)));

  const toggle = (line: Line, distributionId: string, checked: boolean) =>
    update(line.key, {
      available: checked
        ? [...line.available, distributionId]
        : line.available.filter((id) => id !== distributionId),
    });

  const editing = dialog && dialog !== "new" ? lines.find((l) => l.key === dialog) : undefined;

  /** Fin de la modale : la ligne change (ou s'ajoute) dans le brouillon. */
  const applyDialog = (values: ProductValues) => {
    if (editing) {
      update(editing.key, {
        ...values,
        // Sans prix, plus de semaine : le produit n'est pas proposé.
        ...(values.price === "" ? { available: [] } : {}),
      });
    } else {
      setLines((current) => [
        ...current,
        {
          key: `new-${nextKey.current++}`,
          ...values,
          // Nouveau produit avec un prix : disponible à toutes les distributions ouvertes.
          available: values.price === "" ? [] : openIds,
          removed: false,
          archived: false,
        },
      ]);
    }
    setDialog(null);
  };

  const showProblem = (message: string) => {
    setProblem(message);
    requestAnimationFrame(() => summaryRef.current?.focus());
  };

  /** Enregistre le brouillon ; affiche le problème s'il est refusé. */
  const persist = async (): Promise<boolean> => {
    const sent = lines;
    const result = await saveCatalogDraftAction(amapSlug, {
      amapProducerId,
      month: draft.month,
      lines: sent.map(({ itemId, productId, name, price, available, removed, archived }) => ({
        ...(itemId ? { itemId } : {}),
        ...(productId ? { productId } : {}),
        name,
        price,
        available,
        removed,
        archived,
      })),
    });
    if (result.status === "saved") {
      markSaved(comparable(sent));
      setErrors([]);
      setProblem(null);
      return true;
    }
    setErrors(result.status === "invalid" ? result.errors : []);
    showProblem(
      result.status === "invalid"
        ? t("errors.summary")
        : result.status === "duplicate"
          ? t("errors.duplicate", { names: result.names.join(", ") })
          : result.status === "forbidden"
            ? t("errors.forbidden")
            : result.status === "read_only"
              ? t("errors.readOnly")
              : t("errors.error"),
    );
    return false;
  };

  // Pendant l'envoi, les boutons restent actifs (un deuxième clic est ignoré) : un bouton
  // désactivé perdrait le focus clavier.
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || !dirty) return;
    setPending(true);
    const saved = await persist();
    setPending(false);
    if (saved) showSnackbar({ message: t("saved", { month: monthLabel }) });
  };

  /** « Publier pour [mois] » : enregistre d'abord, puis publie. */
  const publish = async () => {
    if (pending) return;
    setPending(true);
    const saved = await persist();
    const result = saved
      ? await publishCatalogAction(amapSlug, { amapProducerId, month: draft.month })
      : null;
    setPending(false);
    if (!result) return;
    if (result.status === "published") {
      showSnackbar({ message: t("published", { month: monthLabel }) });
      return;
    }
    showProblem(
      result.status === "problem"
        ? result.problem.kind === "empty"
          ? t("errors.empty")
          : t("errors.noWeek", { names: result.problem.names.join(", ") })
        : result.status === "read_only"
          ? t("errors.readOnly")
          : result.status === "forbidden"
            ? t("errors.forbidden")
            : t("errors.error"),
    );
  };

  /**
   * « Reprendre les disponibilités de [mois précédent] » (fiche #163) : chaque produit proposé
   * prend les mêmes numéros de semaine que le mois précédent ; un produit absent ce mois-là est
   * décoché, un produit sans prix reste sans semaine. Rien n'est enregistré : « Annuler »
   * rétablit les cases d'avant.
   */
  const reuseWeeks = () => {
    if (!draft.previous) return;
    const weeks = draft.previous.weeks;
    const before = lines;
    setLines(
      lines.map((l) =>
        l.removed || !hasPrice(l)
          ? l
          : {
              ...l,
              available: availabilityForWeeks(
                (l.productId && weeks[l.productId]) || [],
                draft.distributions,
              ),
            },
      ),
    );
    showSnackbar({
      message: t("weeksReused", { previous: previousLabel }),
      onUndo: () => setLines(before),
    });
  };

  const active = lines.filter((l) => !l.removed);
  const removed = lines.filter((l) => l.removed && !l.archived);
  const archived = lines.filter((l) => l.archived);
  const errorOf = (line: Line, field: LineError["field"]) =>
    errors.some((e) => e.field === field && lines.indexOf(line) === e.line);

  if (draft.distributions.length === 0) {
    // Mois passé sans distribution : rien à consulter. Sinon, le calendrier reste à créer.
    return draft.readOnly ? (
      <>
        <Alert severity="info" sx={{ mb: 2 }}>
          {t("readOnly")}
        </Alert>
        <Typography>{t("nothingThisMonth", { month: monthLabel })}</Typography>
      </>
    ) : (
      <Typography>{t("noDistributions", { month: monthLabel })}</Typography>
    );
  }

  const linesProps: LinesProps = {
    lines,
    active,
    distributions: draft.distributions,
    toggle,
    remove: (line) => update(line.key, { removed: true }),
    edit: (line) => setDialog(line.key),
    errorOf,
    readOnly: draft.readOnly,
  };

  /** Une ligne des listes « retirés » et « archivés » : nom, prix, puis ses boutons. */
  const listRow = (line: Line, i: number, actions: React.ReactNode) => (
    <Stack
      component="li"
      key={line.key}
      direction="row"
      spacing={2}
      sx={{
        alignItems: "center",
        flexWrap: "wrap",
        px: 2,
        py: 1,
        borderTop: i === 0 ? 0 : 1,
        borderColor: "divider",
      }}
    >
      <Typography sx={{ flexGrow: 1 }}>{line.name}</Typography>
      <Typography component="span" sx={{ color: "text.secondary" }}>
        <PriceText line={line} />
      </Typography>
      {!draft.readOnly && actions}
    </Stack>
  );

  return (
    <Box component="form" onSubmit={(e) => void save(e)} noValidate>
      <Box ref={summaryRef} tabIndex={-1} sx={{ mb: problem ? 2 : 0 }}>
        {problem && <Alert severity="error">{problem}</Alert>}
      </Box>
      {draft.readOnly && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t("readOnly")}
        </Alert>
      )}
      {!draft.readOnly && draft.status === "published" && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {t("publishedNote")}
        </Alert>
      )}

      {/* Produits affichés d'office, pas encore enregistrés pour ce mois (fiches #163, #190). */}
      {!draft.readOnly && draft.status === null && lines.length > 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t("offeredNote", { month: monthLabel })}
        </Alert>
      )}
      {!draft.readOnly && draft.previous && (
        <Box sx={{ mb: 2 }}>
          <Button variant="outlined" onClick={reuseWeeks}>
            {t("reuseWeeks", { previous: previousLabel })}
          </Button>
          <Typography variant="bodySmall" sx={{ color: "text.secondary", mt: 0.5 }}>
            {t("reuseWeeksHelp", { previous: previousLabel })}
          </Typography>
        </Box>
      )}

      {active.length === 0 ? (
        <Typography sx={{ mb: 2 }}>{t("empty")}</Typography>
      ) : layout === "table" ? (
        <LinesTable {...linesProps} />
      ) : (
        <LinesCards {...linesProps} />
      )}

      {!draft.readOnly && (
        <Box sx={{ mb: 3 }}>
          <Button variant="outlined" startIcon={<Add />} onClick={() => setDialog("new")}>
            {t("add")}
          </Button>
        </Box>
      )}

      {removed.length > 0 && (
        <Box component="section" aria-labelledby="removed-title" sx={{ mb: 3 }}>
          <Typography id="removed-title" variant="titleMedium" component="h2">
            {t("removedTitle", { count: removed.length })}
          </Typography>
          <Typography variant="bodySmall" sx={{ color: "text.secondary", mb: 1 }}>
            {t("removedIntro")}
          </Typography>
          <Paper variant="outlined" component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {removed.map((line, i) =>
              listRow(
                line,
                i,
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    onClick={() =>
                      update(line.key, {
                        removed: false,
                        available: hasPrice(line) ? openIds : [],
                      })
                    }
                    aria-label={t("restoreOf", { name: line.name })}
                  >
                    {t("restore")}
                  </Button>
                  <Button
                    size="small"
                    onClick={() => update(line.key, { archived: true, available: [] })}
                    aria-label={t("archiveOf", { name: line.name })}
                  >
                    {t("archive")}
                  </Button>
                </Stack>,
              ),
            )}
          </Paper>
        </Box>
      )}

      {archived.length > 0 && (
        <Box component="section" aria-labelledby="archived-title" sx={{ mb: 3 }}>
          <Typography id="archived-title" variant="titleMedium" component="h2">
            <Button
              onClick={() => setShowArchived((open) => !open)}
              aria-expanded={showArchived}
              aria-controls={archivedId}
              endIcon={showArchived ? <ExpandLess /> : <ExpandMore />}
              sx={{ font: "inherit", px: 1, ml: -1 }}
            >
              {t("archivedTitle", { count: archived.length })}
            </Button>
          </Typography>
          <Box id={archivedId} hidden={!showArchived}>
            <Typography variant="bodySmall" sx={{ color: "text.secondary", mb: 1 }}>
              {t("archivedIntro")}
            </Typography>
            <Paper variant="outlined" component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {archived.map((line, i) =>
                listRow(
                  line,
                  i,
                  <Button
                    size="small"
                    // Remis en ligne : dans ce catalogue et les suivants, sans semaine cochée.
                    onClick={() =>
                      update(line.key, { archived: false, removed: false, available: [] })
                    }
                    aria-label={t("unarchiveOf", { name: line.name })}
                  >
                    {t("unarchive")}
                  </Button>,
                ),
              )}
            </Paper>
          </Box>
        </Box>
      )}

      {!draft.readOnly && (
        <>
          <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: "action.hover", border: 0 }}>
            <Typography variant="bodySmall">{t("note")}</Typography>
          </Paper>

          <Stack
            direction={layout === "cards" ? "column" : "row"}
            spacing={1}
            sx={{ justifyContent: "flex-end" }}
          >
            <SaveButton
              type="submit"
              variant="outlined"
              fullWidth={layout === "cards"}
              dirty={dirty}
              pending={pending}
            >
              {t("save")}
            </SaveButton>
            <Button
              variant="contained"
              onClick={() => void publish()}
              fullWidth={layout === "cards"}
            >
              {t("publish", { month: monthLabel })}
            </Button>
          </Stack>
        </>
      )}

      {dialog && (
        <ProductDialog
          open
          // Remonté à chaque ouverture : repart des valeurs de la ligne.
          key={dialog}
          title={editing ? t("dialog.editTitle", { name: editing.name }) : t("addTitle")}
          initial={editing ? { name: editing.name, price: editing.price } : { name: "", price: "" }}
          onClose={() => setDialog(null)}
          onSubmit={applyDialog}
        />
      )}
    </Box>
  );
}

/** Message d'erreur d'une ligne, renvoyé par le serveur (nom ou prix refusé). */
function LineErrors({ line, errorOf }: { line: Line; errorOf: LinesProps["errorOf"] }) {
  const t = useTranslations("Catalog");
  const messages = [
    errorOf(line, "name") ? t("errors.name") : null,
    errorOf(line, "price") ? t("errors.price") : null,
  ].filter(Boolean);
  return messages.length > 0 ? (
    <Typography variant="bodySmall" sx={{ color: "error.main", display: "block" }}>
      {messages.join(" ")}
    </Typography>
  ) : null;
}

/** Crayon d'une ligne : ouvre la modale du produit. */
function EditButton({ line, edit }: { line: Line; edit: LinesProps["edit"] }) {
  const t = useTranslations("Catalog");
  return (
    <IconButton onClick={() => edit(line)} aria-label={t("editOf", { name: line.name })}>
      <EditOutlined />
    </IconButton>
  );
}

/** Référent, sur ordinateur : un tableau, une colonne par semaine. */
function LinesTable({
  active,
  distributions,
  toggle,
  remove,
  edit,
  errorOf,
  readOnly,
}: LinesProps) {
  const t = useTranslations("Catalog");
  return (
    <TableContainer component={Paper} variant="outlined" sx={{ overflowX: "auto", mb: 2 }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell scope="col">{t("product")}</TableCell>
            <TableCell scope="col" align="right">
              {t("price")}
            </TableCell>
            {distributions.map((d, index) => (
              <TableCell key={d.id} scope="col" align="center">
                <Stack sx={{ alignItems: "center" }}>
                  <span>{t("week", { number: index + 1 })}</span>
                  <Typography variant="bodySmall" sx={{ color: "text.secondary" }}>
                    {d.isOpen ? day(d.date, "d MMM") : t("closedWeek")}
                  </Typography>
                </Stack>
              </TableCell>
            ))}
            {!readOnly && (
              <TableCell>
                <Box component="span" sx={visuallyHidden}>
                  {t("edit")}
                </Box>
              </TableCell>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {active.map((line) => (
            <TableRow key={line.key}>
              <TableCell sx={{ minWidth: 200 }}>
                {line.name}
                <LineErrors line={line} errorOf={errorOf} />
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                <PriceText line={line} />
              </TableCell>
              {distributions.map((d) => (
                <TableCell key={d.id} align="center">
                  <Checkbox
                    checked={line.available.includes(d.id)}
                    disabled={!d.isOpen || readOnly || !hasPrice(line)}
                    onChange={(e) => toggle(line, d.id, e.target.checked)}
                    slotProps={{
                      input: {
                        "aria-label": t("availableOf", {
                          name: line.name,
                          date: day(d.date, "EEEE d MMMM"),
                        }),
                      },
                    }}
                  />
                </TableCell>
              ))}
              {!readOnly && (
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  <EditButton line={line} edit={edit} />
                  <Button
                    size="small"
                    onClick={() => remove(line)}
                    aria-label={t("removeOf", { name: line.name })}
                  >
                    {t("remove")}
                  </Button>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

/**
 * Producteur, sur téléphone : une carte par produit (nom, prix, puis une case par semaine avec
 * sa date en clair). Les cases d'un produit forment un groupe nommé « Disponibilités de … ».
 */
function LinesCards({
  active,
  distributions,
  toggle,
  remove,
  edit,
  errorOf,
  readOnly,
}: LinesProps) {
  const t = useTranslations("Catalog");
  return (
    <>
      <Typography variant="bodyMedium" sx={{ color: "text.secondary", mb: 1 }}>
        {t("cardsHelp")}
      </Typography>
      <Stack component="ul" spacing={2} sx={{ listStyle: "none", m: 0, p: 0, mb: 3 }}>
        {active.map((line) => (
          <Paper component="li" key={line.key} variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography variant="titleMedium" component="h3">
                    {line.name}
                  </Typography>
                  <Typography component="p" variant="bodyMedium">
                    <PriceText line={line} />
                  </Typography>
                  <LineErrors line={line} errorOf={errorOf} />
                </Box>
                {!readOnly && <EditButton line={line} edit={edit} />}
              </Stack>
              <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
                <Typography component="legend" variant="labelLarge" sx={{ mb: 0.5 }}>
                  {t("availabilityOf", { name: line.name })}
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 2 }}>
                  {distributions.map((d, i) => (
                    <FormControlLabel
                      key={d.id}
                      disabled={!d.isOpen || readOnly || !hasPrice(line)}
                      control={
                        <Checkbox
                          checked={line.available.includes(d.id)}
                          onChange={(e) => toggle(line, d.id, e.target.checked)}
                        />
                      }
                      label={
                        d.isOpen
                          ? t("weekLabel", { number: i + 1, date: day(d.date, "d MMM") })
                          : t("weekClosedLabel", { number: i + 1 })
                      }
                    />
                  ))}
                </Box>
              </Box>
              {!readOnly && (
                <Box>
                  <Button
                    onClick={() => remove(line)}
                    aria-label={t("removeOf", { name: line.name })}
                  >
                    {t("remove")}
                  </Button>
                </Box>
              )}
            </Stack>
          </Paper>
        ))}
      </Stack>
    </>
  );
}

export function CatalogStatusChip({ status }: { status: CatalogDraft["status"] }) {
  const t = useTranslations("Catalog");
  return (
    <Chip
      size="small"
      // Couleurs pleines : un texte orange ou vert sur fond clair manque de contraste.
      color={status === "published" ? "success" : "default"}
      label={
        status === "published"
          ? t("statusPublished")
          : status === "draft"
            ? t("statusDraft")
            : t("statusNew")
      }
    />
  );
}
