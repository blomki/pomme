import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CatalogDraft } from "@/server/catalogs";

import { renderWithIntl } from "../../../tests/setup/render";
import { SnackbarProvider } from "../feedback/SnackbarProvider";

import { CatalogEditor } from "./CatalogEditor";

const saveDraft = vi.fn();
vi.mock("@/server/catalogs-actions", () => ({
  saveCatalogDraftAction: (...args: unknown[]) => saveDraft(...args),
  publishCatalogAction: vi.fn(),
}));

const line = (over: Partial<CatalogDraft["lines"][number]>) => ({
  itemId: null,
  productId: "p",
  name: "Produit",
  priceCents: 300,
  available: [],
  removed: false,
  archived: false,
  ...over,
});

const draft: CatalogDraft = {
  producerName: "Ferme des Saules",
  month: "2027-01",
  status: "draft",
  readOnly: false,
  previous: null,
  distributions: [
    { id: "d1", date: "2027-01-07", isOpen: true },
    { id: "d2", date: "2027-01-14", isOpen: true },
  ],
  lines: [
    line({ itemId: "i1", productId: "eggs", name: "Œufs, boîte de 6", available: ["d1"] }),
    line({ productId: "jam", name: "Confiture, pot de 300 g", priceCents: null }),
    line({ productId: "honey", name: "Miel, pot de 500 g", removed: true, archived: true }),
  ],
};

const renderEditor = () =>
  renderWithIntl(
    <SnackbarProvider>
      <CatalogEditor
        amapSlug="hommesdeterre"
        amapProducerId="ap1"
        draft={draft}
        monthLabel="janvier 2027"
        layout="table"
      />
    </SnackbarProvider>,
  );

const sentLines = () =>
  (saveDraft.mock.calls.at(-1)?.[1] as { lines: Array<Record<string, unknown>> }).lines;

// Saisies au clavier dans une modale : plus lent quand toute la suite tourne en parallèle.
describe("CatalogEditor (#190)", { timeout: 20_000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    saveDraft.mockResolvedValue({ status: "saved" });
  });

  it("n'a pas de champ dans la liste : le crayon ouvre la modale du produit", async () => {
    renderEditor();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Modifier Œufs, boîte de 6" }));
    const dialog = screen.getByRole("dialog", { name: "Modifier Œufs, boîte de 6" });
    const price = within(dialog).getByRole("textbox", { name: "Prix (€)" });
    expect(price).toHaveValue("3,00");
    await userEvent.clear(price);
    await userEvent.type(price, "abc");
    await userEvent.click(within(dialog).getByRole("button", { name: "Valider" }));
    expect(within(dialog).getByText("Prix invalide. Exemple : 4,50.")).toBeInTheDocument();
    await userEvent.clear(price);
    await userEvent.type(price, "3,40");
    await userEvent.click(within(dialog).getByRole("button", { name: "Valider" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("row", { name: /Œufs, boîte de 6/ })).toHaveTextContent(/3,40\s€/);
    // Valider la modale n'enregistre pas le brouillon (seulement « Enregistrer »).
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it("« Enregistrer le brouillon » reste inactif tant que rien n'a changé (#195)", async () => {
    renderEditor();
    const save = screen.getByRole("button", { name: "Enregistrer le brouillon" });
    expect(save).toHaveAttribute("aria-disabled", "true");
    expect(save).toHaveAccessibleDescription("Aucune modification à enregistrer.");
    // Décocher puis recocher une semaine : retour à l'état enregistré.
    const week = screen.getByRole("checkbox", { name: /^Œufs, boîte de 6 disponible le jeudi 14/ });
    await userEvent.click(week);
    expect(save).not.toHaveAttribute("aria-disabled");
    await userEvent.click(week);
    expect(save).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(week);
    await userEvent.click(save);
    expect(saveDraft).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(save).toHaveAttribute("aria-disabled", "true"));
  });

  it("un produit sans prix est affiché, ses semaines restent décochables seulement avec un prix", () => {
    renderEditor();
    expect(screen.getByRole("row", { name: /Confiture/ })).toHaveTextContent("Sans prix");
    expect(
      screen.getByRole("checkbox", { name: /^Confiture, pot de 300 g disponible le jeudi 7/ }),
    ).toBeDisabled();
  });

  it("ajoute un produit par la modale, disponible aux semaines ouvertes s'il a un prix", async () => {
    renderEditor();
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un produit" }));
    const dialog = screen.getByRole("dialog", { name: "Ajouter un produit" });
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: /Produit et conditionnement/ }),
      "Pain, 1 kg",
    );
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Prix (€)" }), "5");
    await userEvent.click(within(dialog).getByRole("button", { name: "Valider" }));
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    expect(sentLines().at(-1)).toMatchObject({
      name: "Pain, 1 kg",
      price: "5",
      available: ["d1", "d2"],
      removed: false,
      archived: false,
    });
  });

  it("retirer, archiver, puis remettre en ligne depuis la liste repliée", async () => {
    renderEditor();
    await userEvent.click(
      screen.getByRole("button", {
        name: "Retirer Œufs, boîte de 6 de ce catalogue et des suivants",
      }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Archiver Œufs, boîte de 6" }));
    const toggle = screen.getByRole("button", { name: /^Produits archivés · 2/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(
      screen.getByRole("button", { name: "Remettre en ligne : Miel, pot de 500 g" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    const sent = sentLines();
    expect(sent.find((l) => l.productId === "eggs")).toMatchObject({
      removed: true,
      archived: true,
      available: [],
    });
    expect(sent.find((l) => l.productId === "honey")).toMatchObject({
      removed: false,
      archived: false,
      available: [],
    });
  });
});
