import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";
import { SnackbarProvider } from "../feedback/SnackbarProvider";

import { ProducerArchiveSection } from "./ProducerArchiveSection";

const archive = vi.fn();
const restore = vi.fn();
vi.mock("@/server/producers-actions", () => ({
  archiveProducerAction: (...args: unknown[]) => archive(...args),
  restoreProducerAction: (...args: unknown[]) => restore(...args),
}));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const renderSection = () =>
  renderWithIntl(
    <SnackbarProvider>
      <ProducerArchiveSection
        amapSlug="hommesdeterre"
        producer={{ id: "ap1", name: "Ferme des Saules" }}
      />
    </SnackbarProvider>,
  );

describe("ProducerArchiveSection (#189)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("confirme, archive, revient à la liste et propose d'annuler", async () => {
    archive.mockResolvedValue({ status: "archived", name: "Ferme des Saules" });
    restore.mockResolvedValue({ status: "restored" });
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Archiver ce producteur" }));
    const dialog = screen.getByRole("dialog", { name: "Archiver Ferme des Saules ?" });
    expect(within(dialog).getByText(/restent dans l'historique des foyers/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Archiver" }));

    expect(archive).toHaveBeenCalledWith("hommesdeterre", { amapProducerId: "ap1" });
    expect(push).toHaveBeenCalledWith("/hommesdeterre/admin/producteurs");
    expect(await screen.findByText("Ferme des Saules est archivé.")).toBeInTheDocument();

    // La confirmation se ferme ; reste le bouton « Annuler » du message.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(restore).toHaveBeenCalledWith("hommesdeterre", { amapProducerId: "ap1" });
    expect(
      await screen.findByText("Ferme des Saules est de retour, avec ses référents."),
    ).toBeInTheDocument();
    expect(push).toHaveBeenLastCalledWith("/hommesdeterre/admin/producteurs/ap1");
  });

  it("fermer la confirmation n'archive rien", async () => {
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Archiver ce producteur" }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Annuler" }),
    );
    expect(archive).not.toHaveBeenCalled();
  });

  it("refusé : dit ce qui reste à distribuer et à remettre", async () => {
    archive.mockResolvedValue({
      status: "blocked",
      blockers: [
        { kind: "pending_orders", count: 3 },
        { kind: "unsettled_cheques", count: 1 },
      ],
    });
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Archiver ce producteur" }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Archiver" }),
    );
    expect(
      await screen.findByText("Ferme des Saules ne peut pas encore être archivé :"),
    ).toBeInTheDocument();
    expect(screen.getByText("3 lignes de commande restent à distribuer ;")).toBeInTheDocument();
    expect(screen.getByText("1 chèque n'est pas encore remis au producteur.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("erreur : reste dans la confirmation, avec un message", async () => {
    archive.mockResolvedValue({ status: "forbidden" });
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Archiver ce producteur" }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Archiver" }),
    );
    expect(
      await within(screen.getByRole("dialog")).findByText("L'archivage n'a pas abouti. Réessayez."),
    ).toBeInTheDocument();
  });
});
