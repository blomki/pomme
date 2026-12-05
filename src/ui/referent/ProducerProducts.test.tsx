import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";

import { ProducerProducts } from "./ProducerProducts";

const product = (name: string, priceCents: number | null, removed = false, archived = false) => ({
  productId: name,
  name,
  priceCents,
  removed,
  archived,
});

describe("ProducerProducts (#191)", () => {
  it("liste les produits proposés, prix ou « Sans prix », et replie les retirés et archivés", async () => {
    renderWithIntl(
      <ProducerProducts
        amapSlug="hommesdeterre"
        producer={{ id: "ap1", name: "Ferme du Coteau" }}
        products={[
          product("Œufs, boîte de 6", 320),
          product("Terrine, 180 g", null),
          product("Pintade", 1500, true),
          product("Canard gras", 2400, true, true),
        ]}
      />,
    );
    const table = screen.getByRole("table", { name: "Produits de Ferme du Coteau" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/^Œufs, boîte de 63,20\s€$/),
      "Terrine, 180 gSans prix",
    ]);
    const toggle = screen.getByRole("button", { name: "2 produits retirés ou archivés" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Pintade")).not.toBeVisible();
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Pintade")).toBeVisible();
    expect(screen.getByRole("link", { name: "Préparer le catalogue du mois" })).toHaveAttribute(
      "href",
      "/hommesdeterre/referent/catalogue?producteur=ap1",
    );
  });

  it("sans produit proposé : le dit", () => {
    renderWithIntl(
      <ProducerProducts
        amapSlug="hommesdeterre"
        producer={{ id: "ap1", name: "F" }}
        products={[]}
      />,
    );
    expect(screen.getByText("Aucun produit proposé pour l'instant.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
