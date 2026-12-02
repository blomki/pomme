import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";
import { SnackbarProvider } from "../feedback/SnackbarProvider";

import { SocialLinksForm } from "./SocialLinksForm";

const save = vi.fn();
const refresh = vi.fn();
vi.mock("@/server/amap-settings-actions", () => ({
  saveSocialLinksAction: (...args: unknown[]) => save(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const renderForm = () =>
  renderWithIntl(
    <SnackbarProvider>
      <SocialLinksForm
        amapSlug="hommesdeterre"
        links={{ facebook: "https://facebook.com/amap", instagram: "", youtube: "" }}
      />
    </SnackbarProvider>,
  );

describe("SocialLinksForm", () => {
  beforeEach(() => vi.clearAllMocks());

  it("envoie les trois adresses, puis confirme", async () => {
    save.mockResolvedValue({ status: "saved" });
    renderForm();
    const form = screen.getByRole("region", { name: "Réseaux sociaux" });
    expect(screen.getByRole("textbox", { name: "Facebook" })).toHaveValue(
      "https://facebook.com/amap",
    );
    await userEvent.type(
      screen.getByRole("textbox", { name: "Instagram" }),
      "https://instagram.com/amap",
    );
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer les réseaux sociaux" }));
    expect(save).toHaveBeenCalledWith("hommesdeterre", {
      facebook: "https://facebook.com/amap",
      instagram: "https://instagram.com/amap",
      youtube: "",
    });
    expect(await screen.findByText("Réseaux sociaux enregistrés.")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
    expect(form).toBeInTheDocument();
  });

  it("explique une adresse refusée, sous le bon champ", async () => {
    save.mockResolvedValue({
      status: "invalid",
      problems: [{ field: "youtube", problem: "wrong_domain" }],
    });
    renderForm();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer les réseaux sociaux" }));
    expect(await screen.findByRole("textbox", { name: "YouTube" })).toHaveAccessibleDescription(
      "Ce n'est pas une adresse YouTube.",
    );
  });
});
