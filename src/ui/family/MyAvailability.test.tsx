import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";
import { SnackbarProvider } from "../feedback/SnackbarProvider";

import { MyAvailability } from "./MyAvailability";

const save = vi.fn();
vi.mock("@/server/duty-plans-actions", () => ({
  saveMyAvailabilityAction: (...args: unknown[]) => save(...args),
}));

const distributions = [
  { id: "d1", date: "2027-01-07" },
  { id: "d2", date: "2027-01-14" },
  { id: "d3", date: "2027-02-04" },
];

const renderScreen = (props: Partial<Parameters<typeof MyAvailability>[0]> = {}) =>
  renderWithIntl(
    <SnackbarProvider>
      <MyAvailability
        amapSlug="hommesdeterre"
        planId="plan"
        deadlineOn="2026-12-13"
        phase="open"
        distributions={distributions}
        unavailable={[]}
        answeredOn={null}
        {...props}
      />
    </SnackbarProvider>,
  );

describe("MyAvailability (#154)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("propose un interrupteur par distribution, activé par défaut, groupé par mois, sans compteur", () => {
    renderScreen();
    const switches = screen.getAllByRole("switch");
    expect(switches).toHaveLength(3);
    for (const s of switches) expect(s).toBeChecked();
    expect(screen.getByRole("switch", { name: "Disponible le jeudi 7 janvier" })).toBeEnabled();
    expect(screen.getByRole("group", { name: "janvier 2027" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "février 2027" })).toBeInTheDocument();
    expect(screen.queryByText("Indisponible")).not.toBeInTheDocument();
    expect(screen.queryByText(/sur 3/)).not.toBeInTheDocument();
  });

  it("désactiver une date (en cliquant la carte) l'envoie comme indisponibilité, la réactiver la retire", async () => {
    save.mockResolvedValue({ status: "saved" });
    renderScreen();
    await userEvent.click(screen.getByText("jeudi 14 janvier"));
    expect(
      screen.getByRole("switch", { name: "Disponible le jeudi 14 janvier" }),
    ).not.toBeChecked();
    expect(screen.getByText("Indisponible")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: "Disponible le jeudi 7 janvier" }));
    await userEvent.click(screen.getByRole("switch", { name: "Disponible le jeudi 7 janvier" }));
    await userEvent.click(screen.getByRole("button", { name: "Envoyer" }));
    expect(save).toHaveBeenCalledWith("hommesdeterre", { planId: "plan", distributionIds: ["d2"] });
    expect(await screen.findByText("Disponibilités envoyées.")).toBeInTheDocument();
  });

  it("tout activé : « disponible partout »", () => {
    renderScreen();
    expect(
      screen.getByRole("button", { name: "Envoyer : disponible partout" }),
    ).toBeInTheDocument();
  });

  it("après la date limite, interrupteurs en lecture seule et pas de bouton", () => {
    renderScreen({ phase: "closed", unavailable: ["d1"], answeredOn: "2026-12-01" });
    for (const s of screen.getAllByRole("switch")) expect(s).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Disponible le jeudi 7 janvier" })).not.toBeChecked();
    expect(screen.getByText("Indisponible")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
