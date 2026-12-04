import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";

import { PublicSiteShell } from "./PublicSiteShell";

vi.mock("next/navigation", () => ({ usePathname: () => "/hommesdeterre/blog" }));

const amap = { slug: "hommesdeterre", name: "AMAP de Cambremer", logoUrl: null };
const menu = [
  { title: "Accueil", path: "" },
  { title: "Le blog", path: "/blog" },
];

const renderShell = (over: Partial<Parameters<typeof PublicSiteShell>[0]> = {}) =>
  renderWithIntl(
    <PublicSiteShell
      amap={amap}
      menu={menu}
      legalPath="/mentions-legales"
      socialLinks={[{ network: "facebook", url: "https://www.facebook.com/amap" }]}
      {...over}
    >
      <p>Contenu</p>
    </PublicSiteShell>,
  );

describe("PublicSiteShell", () => {
  it("en-tête : nom ou logo vers l'accueil, menu avec la page courante, bouton Connexion", () => {
    renderShell();
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "AMAP de Cambremer" })).toHaveAttribute(
      "href",
      "/hommesdeterre",
    );
    const nav = screen.getByRole("navigation", { name: "Menu du site" });
    expect(within(nav).getByRole("link", { name: "Le blog" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(header).getByRole("link", { name: "Connexion" })).toHaveAttribute(
      "href",
      "/connexion",
    );
  });

  it("connecté : prénom et initiale du nom, vers son espace (#185)", () => {
    renderShell({
      viewer: {
        shortName: "Camille D.",
        fullName: "Camille Durand",
        href: "/hommesdeterre/famille",
      },
    });
    const header = screen.getByRole("banner");
    expect(within(header).queryByRole("link", { name: "Connexion" })).not.toBeInTheDocument();
    const mySpace = within(header).getByRole("link", {
      name: "Camille D., mon espace (Camille Durand)",
    });
    expect(mySpace).toHaveAttribute("href", "/hommesdeterre/famille");
    expect(mySpace).toHaveTextContent("Camille D.");
    // Le lien « Espace des membres » du pied de page mène aussi à son espace.
    expect(
      within(screen.getByRole("contentinfo")).getByRole("link", { name: "Espace des membres" }),
    ).toHaveAttribute("href", "/hommesdeterre/famille");
  });

  it("le logo porte le nom de l'AMAP", () => {
    renderShell({ amap: { ...amap, logoUrl: "https://stockage.example.org/logo.webp" } });
    expect(screen.getByRole("img", { name: "AMAP de Cambremer" })).toBeInTheDocument();
  });

  it("le bouton Menu ouvre et ferme le menu (téléphone)", async () => {
    renderShell();
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls", "menu-du-site");
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("pied de page : réseaux sociaux, puis les liens du site", () => {
    renderShell();
    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer).getByRole("link", { name: "AMAP de Cambremer sur Facebook" }),
    ).toHaveAttribute("href", "https://www.facebook.com/amap");
    const links = within(
      within(footer).getByRole("navigation", { name: "Liens du site" }),
    ).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "Accueil",
      "Le blog",
      "Demander à adhérer",
      "Mentions légales",
      "Espace des membres",
    ]);
  });

  it("mentions légales mises aussi dans le menu : un seul lien en pied de page", () => {
    renderShell({ menu: [...menu, { title: "Mentions légales", path: "/mentions-legales" }] });
    const nav = within(screen.getByRole("contentinfo")).getByRole("navigation", {
      name: "Liens du site",
    });
    expect(within(nav).getAllByRole("link", { name: "Mentions légales" })).toHaveLength(1);
  });

  it("sans réseau ni menu : ni icône ni bouton Menu", () => {
    renderShell({ socialLinks: [], menu: [] });
    expect(screen.queryByRole("button", { name: "Menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /sur Facebook/ })).not.toBeInTheDocument();
  });
});
