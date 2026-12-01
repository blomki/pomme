import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";
import { SnackbarProvider } from "../feedback/SnackbarProvider";

import { MissingMonthsAlert, monthsLabel } from "./MissingMonthsAlert";

const create = vi.fn();
const refresh = vi.fn();
vi.mock("@/server/duty-plans-actions", () => ({
  createMissingQuarterDistributionsAction: (...args: unknown[]) => create(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const renderAlert = (props: Partial<Parameters<typeof MissingMonthsAlert>[0]> = {}) =>
  renderWithIntl(
    <SnackbarProvider>
      <MissingMonthsAlert
        amapSlug="hommesdeterre"
        quarterStart="2027-01-01"
        missing={["2027-02", "2027-03"]}
        configured
        {...props}
      />
    </SnackbarProvider>,
  );

describe("MissingMonthsAlert (#158)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("nomme les mois", () => {
    expect(monthsLabel(["2027-02", "2027-03"])).toBe("février et mars 2027");
    expect(monthsLabel(["2027-01", "2027-02", "2027-03"])).toBe("janvier, février et mars 2027");
    expect(monthsLabel(["2027-03"])).toBe("mars 2027");
  });

  it("signale les mois vides et crée les distributions manquantes", async () => {
    create.mockResolvedValue({ status: "generated", created: 8, months: ["2027-02", "2027-03"] });
    renderAlert();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "février et mars 2027 n'ont pas encore de distributions",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Créer les distributions manquantes du trimestre" }),
    );
    expect(create).toHaveBeenCalledWith("hommesdeterre", "2027-01-01");
    expect(await screen.findByText("8 distributions créées.")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it("sans distribution habituelle, renvoie vers « Distributions »", () => {
    renderAlert({ configured: false, missing: ["2027-03"] });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "mars 2027 n'a pas encore de distributions",
    );
    expect(screen.getByRole("link", { name: "Régler la distribution habituelle" })).toHaveAttribute(
      "href",
      "/hommesdeterre/admin/distributions",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("ne montre rien quand le trimestre est complet", () => {
    const { container } = renderAlert({ missing: [] });
    expect(container.querySelector("[role=alert]")).toBeNull();
  });
});
