import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { OrderPeriodView } from "@/server/order-periods";

import { renderWithIntl } from "../../../tests/setup/render";

import { OrderPeriodCard } from "./OrderPeriodCard";

const period = (overrides: Partial<OrderPeriodView> = {}): OrderPeriodView => ({
  month: "2027-01",
  id: "p1",
  status: "open",
  opensOn: "2026-12-01",
  closesOn: "2026-12-02",
  closedOn: null,
  reopened: false,
  orderedHouseholds: 2,
  activeHouseholds: 48,
  ...overrides,
});

describe("OrderPeriodCard (#172)", () => {
  it("résume la période ouverte et mène à la page Commandes, sans autre action", () => {
    renderWithIntl(<OrderPeriodCard amapSlug="hommesdeterre" period={period()} />);
    const card = screen.getByRole("region", { name: "Commandes de janvier" });
    expect(card).toHaveTextContent("2 foyers sur 48 ont commandé");
    expect(card).toHaveTextContent("Ouvertes du 1 décembre au 2 décembre.");
    expect(screen.getByRole("link", { name: "Gestion des commandes" })).toHaveAttribute(
      "href",
      "/hommesdeterre/admin/commandes",
    );
    // Dates, relance et clôture sont sur la page Commandes.
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("sans période, annonce les dates à fixer, sans avancement", () => {
    renderWithIntl(
      <OrderPeriodCard amapSlug="hommesdeterre" period={period({ id: null, status: "none" })} />,
    );
    expect(screen.getByText("Dates à fixer : du 1 décembre au 2 décembre proposés.")).toBeVisible();
    expect(screen.queryByText(/ont commandé/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gestion des commandes" })).toBeVisible();
  });
});
