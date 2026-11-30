import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";

import { FamilyBottomNavigation } from "./FamilyBottomNavigation";

let pathname = "/hommesdeterre/famille";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const nav = () => screen.getByRole("navigation", { name: "Navigation de l'espace famille" });
const current = () =>
  screen
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);

describe("FamilyBottomNavigation", () => {
  beforeEach(() => {
    pathname = "/hommesdeterre/famille";
  });

  it("propose Accueil, Commande, Chèques et Profil, dans cet ordre", () => {
    renderWithIntl(<FamilyBottomNavigation amapSlug="hommesdeterre" />);
    expect(nav()).toBeInTheDocument();
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Accueil", "Commande", "Chèques", "Profil"]);
    expect(screen.getByRole("link", { name: "Commande" })).toHaveAttribute(
      "href",
      "/hommesdeterre/famille/commande",
    );
    expect(current()).toEqual(["Accueil"]);
  });

  it.each([
    "/hommesdeterre/famille/commande",
    "/hommesdeterre/famille/commande/0193a",
    "/hommesdeterre/famille/commande/recapitulatif",
  ])("« Commande » est la page courante sur %s", (path) => {
    pathname = path;
    renderWithIntl(<FamilyBottomNavigation amapSlug="hommesdeterre" />);
    expect(current()).toEqual(["Commande"]);
  });
});
