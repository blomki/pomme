import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DEFAULT_HOME_SECTIONS, type HomeSections } from "@/domain/home-sections";
import type { PublicHome as PublicHomeData } from "@/server/pages";

import { renderWithIntl } from "../../../tests/setup/render";

import { PublicHome } from "./PublicHome";

const home: PublicHomeData = {
  producers: [
    {
      name: "Le bois de Canon",
      category: "Produits laitiers",
      shortDescription: "Du lait frais et des yaourts.",
      photoUrl: "https://stockage.example.org/producteurs/lait.webp",
      photoAlt: "Une bouteille de lait souriante",
      distanceKm: 8,
    },
    {
      name: "La ferme de la Mimarnel",
      category: "Légumes",
      shortDescription: "",
      photoUrl: null,
      photoAlt: "",
      distanceKm: null,
    },
  ],
  nextDistribution: {
    date: "2026-11-05",
    startTime: "18:00",
    endTime: "19:30",
    place: "Ferme de la Mimarnel",
  },
  latestPost: {
    title: "Retour sur notre récolte solidaire",
    summary: "Le travail de la terre à l'honneur.",
    path: "/blog/recolte",
    publishedOn: "2026-10-30",
    imageUrl: "https://stockage.example.org/pages/panier.webp",
    imageAlt: "Un panier de courges",
  },
};

const renderHome = (sections: HomeSections = DEFAULT_HOME_SECTIONS, data = home) =>
  renderWithIntl(
    <PublicHome
      amap={{ slug: "hommesdeterre", name: "AMAP de Cambremer" }}
      summary="Des paniers chaque jeudi."
      text=""
      sections={sections}
      home={data}
    />,
  );

describe("PublicHome", () => {
  it("bandeau : le nom de l'AMAP et le résumé quand rien n'est saisi", () => {
    renderHome();
    expect(screen.getByRole("heading", { level: 1, name: "AMAP de Cambremer" })).toBeVisible();
    expect(screen.getByText("Des paniers chaque jeudi.")).toBeInTheDocument();
  });

  it("bandeau : titre, sous-titre et illustration saisis", () => {
    renderHome({
      ...DEFAULT_HOME_SECTIONS,
      hero: {
        visible: true,
        title: "Ceci n'est pas une carotte",
        subtitle: "Un témoin de relais.",
        imageUrl: "https://stockage.example.org/pages/carotte.webp",
        imageAlt: "",
      },
    });
    const hero = screen.getByRole("region", { name: "Ceci n'est pas une carotte" });
    expect(within(hero).getByText("Un témoin de relais.")).toBeInTheDocument();
    // Illustration décorative : présente, mais ignorée par les lecteurs d'écran.
    expect(within(hero).queryByRole("img")).toBeNull();
    expect(hero.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("billet mis en avant : image, titre, résumé et « Lire la suite »", () => {
    renderHome();
    const post = screen.getByRole("region", { name: "Le billet de blog" });
    expect(within(post).getByRole("img", { name: "Un panier de courges" })).toBeInTheDocument();
    expect(
      within(post).getByRole("heading", { level: 3, name: "Retour sur notre récolte solidaire" }),
    ).toBeInTheDocument();
    expect(
      within(post).getByRole("link", {
        name: /^Lire la suite\s*:\s*Retour sur notre récolte solidaire$/,
      }),
    ).toHaveAttribute("href", "/hommesdeterre/blog/recolte");
  });

  it("prochaine distribution : la date en grand, puis le jour, l'heure, le lieu et l'adhésion", () => {
    renderHome();
    const calendar = screen.getByRole("region", { name: "Prochaine distribution" });
    expect(within(calendar).getByText("05/11")).toHaveAttribute("aria-hidden", "true");
    expect(
      within(calendar).getByText("jeudi 5 novembre 2026, de 18:00 à 19:30"),
    ).toBeInTheDocument();
    expect(within(calendar).getByText("Ferme de la Mimarnel")).toBeInTheDocument();
    expect(within(calendar).getByRole("link", { name: "Rejoindre l'AMAP" })).toHaveAttribute(
      "href",
      "/hommesdeterre/adherer",
    );
  });

  it("producteurs : catégorie, distance, illustration, nom et description ; aucun autre bouton", () => {
    renderHome();
    const list = screen.getByRole("region", { name: "Les producteurs" });
    const [first, second] = within(list).getAllByRole("listitem");
    expect(within(first!).getByText("Produits laitiers")).toBeInTheDocument();
    expect(within(first!).getByText(/8 km/)).toHaveTextContent("Distance : 8 km");
    expect(
      within(first!).getByRole("img", { name: "Une bouteille de lait souriante" }),
    ).toBeInTheDocument();
    expect(
      within(first!).getByRole("heading", { level: 3, name: "Le bois de Canon" }),
    ).toBeVisible();
    expect(within(second!).queryByText(/km/)).toBeNull();
    expect(within(list).queryAllByRole("button")).toEqual([]);
    expect(within(list).queryAllByRole("link")).toEqual([]);
  });

  it("une section masquée ne s'affiche pas ; sans bandeau, un titre de niveau 1 reste", () => {
    renderHome({
      hero: { ...DEFAULT_HOME_SECTIONS.hero, visible: false },
      latestPost: { visible: false },
      nextDistribution: { visible: false },
      producers: { visible: false },
    });
    expect(
      screen.getByRole("heading", { level: 1, name: "AMAP de Cambremer" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("sans billet ni producteur, ces sections disparaissent ; sans distribution, un message", () => {
    renderHome(DEFAULT_HOME_SECTIONS, {
      producers: [],
      nextDistribution: null,
      latestPost: null,
    });
    expect(screen.queryByRole("region", { name: "Le billet de blog" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Les producteurs" })).toBeNull();
    const calendar = screen.getByRole("region", { name: "Prochaine distribution" });
    expect(
      within(calendar).getByText("La prochaine date sera bientôt annoncée."),
    ).toBeInTheDocument();
    expect(within(calendar).getByRole("link", { name: "Rejoindre l'AMAP" })).toBeInTheDocument();
  });
});
