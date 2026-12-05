import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";
import { SnackbarProvider } from "../feedback/SnackbarProvider";

import { ParametersCard } from "./ParametersCard";

const save = vi.fn();
const refresh = vi.fn();
vi.mock("@/server/amap-settings-actions", () => ({
  saveAmapParametersAction: (...args: unknown[]) => save(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const values = {
  volunteersPerDistribution: 3,
  experiencedThreshold: 6,
  membershipExpiryAlertDays: 30,
  orderReminderDays: 2,
};

const renderCard = () =>
  renderWithIntl(
    <SnackbarProvider>
      <ParametersCard
        amapSlug="hommesdeterre"
        topic="duties"
        keys={["volunteersPerDistribution", "experiencedThreshold"]}
        values={values}
      />
    </SnackbarProvider>,
  );

describe("ParametersCard", () => {
  beforeEach(() => vi.clearAllMocks());

  it("montre seulement les paramètres de son thème, sous un titre", () => {
    renderCard();
    expect(screen.getByRole("region", { name: "Réglages des permanences" })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Bénévoles par distribution" })).toHaveValue(3);
    expect(screen.getByRole("spinbutton", { name: /Seuil « expérimenté »/ })).toHaveValue(6);
    expect(screen.queryByRole("spinbutton", { name: /Rappel/ })).not.toBeInTheDocument();
  });

  it("n'a rien à enregistrer tant qu'aucun paramètre n'a changé", async () => {
    renderCard();
    const button = screen.getByRole("button", { name: "Enregistrer ces réglages" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription("Aucune modification à enregistrer.");
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(save).not.toHaveBeenCalled();
  });

  it("n'envoie que ses paramètres, puis confirme l'enregistrement", async () => {
    save.mockResolvedValue({ status: "saved" });
    renderCard();
    const volunteers = screen.getByRole("spinbutton", { name: "Bénévoles par distribution" });
    await userEvent.clear(volunteers);
    await userEvent.type(volunteers, "4");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer ces réglages" }));
    expect(save).toHaveBeenCalledWith("hommesdeterre", {
      volunteersPerDistribution: "4",
      experiencedThreshold: "6",
    });
    expect(await screen.findByText("Réglages enregistrés.")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
    // Enregistré : le bouton redevient inactif.
    expect(screen.getByRole("button", { name: "Enregistrer ces réglages" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("signale un paramètre hors de ses bornes", async () => {
    save.mockResolvedValue({
      status: "invalid",
      problems: [{ field: "volunteersPerDistribution", problem: "range" }],
    });
    renderCard();
    const volunteers = screen.getByRole("spinbutton", { name: "Bénévoles par distribution" });
    await userEvent.clear(volunteers);
    await userEvent.type(volunteers, "40");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer ces réglages" }));
    expect(
      await screen.findByText("Rien n'a été enregistré. Corrigez les champs signalés."),
    ).toBeInTheDocument();
    expect(screen.getByText("Nombre entier de 1 à 20.")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("spinbutton", { name: "Bénévoles par distribution" }),
      ).toHaveAttribute("aria-invalid", "true"),
    );
  });

  it("dit quand l'action est réservée aux administrateurs", async () => {
    save.mockResolvedValue({ status: "forbidden" });
    renderCard();
    await userEvent.type(screen.getByRole("spinbutton", { name: /Seuil « expérimenté »/ }), "0");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer ces réglages" }));
    expect(
      await screen.findByText("Action réservée aux administrateurs de l'AMAP."),
    ).toBeInTheDocument();
  });
});
