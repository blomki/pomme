import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";
import { SnackbarProvider } from "../feedback/SnackbarProvider";

import { ArchivedProducersList } from "./ArchivedProducersList";

const restore = vi.fn();
vi.mock("@/server/producers-actions", () => ({
  restoreProducerAction: (...args: unknown[]) => restore(...args),
}));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const renderList = (producers: Parameters<typeof ArchivedProducersList>[0]["producers"]) =>
  renderWithIntl(
    <SnackbarProvider>
      <ArchivedProducersList amapSlug="hommesdeterre" producers={producers} />
    </SnackbarProvider>,
  );

describe("ArchivedProducersList (#189)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("montre chaque producteur archivé et le rétablit", async () => {
    restore.mockResolvedValue({ status: "restored" });
    renderList([
      {
        id: "ap1",
        name: "Ferme des Saules",
        category: "Légumes",
        archivedAt: "2026-12-04T10:00:00Z",
      },
    ]);
    expect(screen.getByText("Légumes · archivé le 4 décembre 2026")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Rétablir Ferme des Saules" }));
    expect(restore).toHaveBeenCalledWith("hommesdeterre", { amapProducerId: "ap1" });
    expect(
      await screen.findByText("Ferme des Saules est de retour, avec ses référents."),
    ).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it("échec : le dit", async () => {
    restore.mockResolvedValue({ status: "not_found" });
    renderList([
      { id: "ap1", name: "Ferme des Saules", category: "", archivedAt: "2026-12-04T10:00:00Z" },
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Rétablir Ferme des Saules" }));
    expect(
      await screen.findByText("Le producteur n'a pas pu être rétabli. Réessayez."),
    ).toBeInTheDocument();
  });

  it("liste vide", () => {
    renderList([]);
    expect(screen.getByText("Aucun producteur archivé.")).toBeInTheDocument();
  });
});
