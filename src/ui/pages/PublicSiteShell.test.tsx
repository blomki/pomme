import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";

import { PublicSiteShell } from "./PublicSiteShell";

vi.mock("next/navigation", () => ({ usePathname: () => "/hommesdeterre/blog/visite" }));

const menu = [
  { title: "Accueil", path: "" },
  { title: "Le blog", path: "/blog" },
  { title: "Nos producteurs", path: "/producteurs" },
];

const renderShell = (props: Partial<Parameters<typeof PublicSiteShell>[0]> = {}) =>
  renderWithIntl(
    <PublicSiteShell
      amap={{ slug: "hommesdeterre", name: "AMAP de Cambremer", logoUrl: null }}
      menu={menu}
      legalPath="/mentions-legales"
      socialLinks={[
        { network: "facebook", url: "https://www.facebook.com/amap" },
        { network: "youtube", url: "https://youtube.com/@amap" },
      ]}
      signedIn={false}
      {...props}
    >
      <p>Contenu</p>
    </PublicSiteShell>,
  );

describe("PublicSiteShell", () => {
  it("en-tête : le logo porte le nom de l'AMAP, et mène à l'accueil", () => {
    renderShell({
      amap: {
        slug: "hommesdeterre",
        name: "AMAP de Cambremer",
        logoUrl: "https://x.example/l.png",
      },
    });
    const logo = screen.getByRole("img", { name: "AMAP de Cambremer" });
    expect(logo.closest("a")).toHaveAttribute("href", "/hommesdeterre");
  });

  it("en-tête : sans logo, le nom de l'AMAP s'affiche", () => {
    renderShell();
    expect(screen.getByRole("link", { name: "AMAP de Cambremer" })).toHaveAttribute(
      "href",
      "/hommesdeterre",
    );
  });

  it("le bouton « Menu » ouvre le tiroir : menu, page courante, Connexion", async () => {
    renderShell();
    const open = screen.getByRole("button", { name: "Menu" });
    expect(open).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(open);
    const drawer = screen.getByRole("presentation");
    const nav = within(drawer).getByRole("navigation", { name: "Menu du site" });
    // Sous-page du blog : « Le blog » reste en valeur, sans être « la » page courante.
    expect(within(nav).getByRole("link", { name: "Le blog" })).not.toHaveAttribute("aria-current");
    expect(within(drawer).getByRole("link", { name: "Connexion" })).toHaveAttribute(
      "href",
      "/connexion",
    );
    await userEvent.click(within(drawer).getByRole("button", { name: "Fermer le menu" }));
    expect(open).toHaveAttribute("aria-expanded", "false");
  });

  it("personne connectée : « Mon espace » à la place de « Connexion »", async () => {
    renderShell({ signedIn: true });
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("link", { name: "Mon espace" })).toHaveAttribute("href", "/compte");
    expect(screen.queryByRole("link", { name: "Connexion" })).toBeNull();
  });

  it("pied de page : réseaux sociaux, puis les liens du site", () => {
    renderShell();
    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer).getByRole("link", { name: "Facebook de AMAP de Cambremer" }),
    ).toHaveAttribute("href", "https://www.facebook.com/amap");
    expect(
      within(footer).getByRole("link", { name: "YouTube de AMAP de Cambremer" }),
    ).toBeInTheDocument();
    expect(within(footer).queryByRole("link", { name: /Instagram/ })).toBeNull();
    const links = within(within(footer).getByRole("navigation", { name: "Liens du site" }))
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["Accueil", "/hommesdeterre"],
      ["Le blog", "/hommesdeterre/blog"],
      ["Nos producteurs", "/hommesdeterre/producteurs"],
      ["Nous rejoindre", "/hommesdeterre/adherer"],
      ["Mentions légales", "/hommesdeterre/mentions-legales"],
      ["Espace des membres", "/connexion"],
    ]);
  });

  it("pied de page : sans réseau social, pas d'icône ; pas de « Nous rejoindre » en double", () => {
    renderShell({
      socialLinks: [],
      menu: [...menu, { title: "Nous rejoindre", path: "/nous-rejoindre" }],
    });
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).queryByRole("list", { name: /réseaux/ })).toBeNull();
    expect(within(footer).getAllByRole("link", { name: "Nous rejoindre" })).toHaveLength(1);
    expect(within(footer).getByRole("link", { name: "Nous rejoindre" })).toHaveAttribute(
      "href",
      "/hommesdeterre/nous-rejoindre",
    );
    expect(within(footer).queryByRole("link", { name: /de AMAP de Cambremer$/ })).toBeNull();
  });
});
