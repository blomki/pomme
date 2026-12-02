import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DEFAULT_HOME_SECTIONS, type HomeSections } from "@/domain/home-sections";
import type { PublicHome } from "@/server/pages";

import { renderWithIntl } from "../../../tests/setup/render";

import { PublicHomeView } from "./PublicHomeView";

const home: PublicHome = {
  producers: [
    {
      name: "La ferme de la Mimarnel",
      category: "Légumes",
      shortDescription: "Des légumes de saison.",
      photoUrl: "https://stockage.example.org/poireau.webp",
      photoAlt: "",
      distanceKm: 2,
    },
    {
      name: "Le verger",
      category: "",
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
    place: "Salle des fêtes",
  },
  latestPost: {
    title: "Retour sur notre dernière récolte",
    summary: "Le travail de la terre à Cambremer.",
    path: "/blog/recolte",
    publishedOn: "2026-11-01",
    imageUrl: "https://stockage.example.org/panier.webp",
    imageAlt: "Un panier de courges",
  },
};

const amap = { slug: "hommesdeterre", name: "AMAP de Cambremer" };

const renderHome = (sections: HomeSections = DEFAULT_HOME_SECTIONS, data = home) =>
  renderWithIntl(
    <PublicHomeView amap={amap} summary="Des paniers locaux." sections={sections} home={data} />,
  );

describe("PublicHomeView", () => {
  it("montre le bandeau, le billet, la prochaine distribution et les producteurs", () => {
    renderHome({
      ...DEFAULT_HOME_SECTIONS,
      hero: {
        visible: true,
        title: "Ceci n'est pas une carotte",
        subtitle: "C'est un témoin de relais.",
        imageUrl: "https://stockage.example.org/carotte.webp",
        imageAlt: "",
      },
    });
    expect(
      screen.getByRole("heading", { level: 1, name: "Ceci n'est pas une carotte" }),
    ).toBeInTheDocument();
    expect(screen.getByText("C'est un témoin de relais.")).toBeInTheDocument();

    const post = screen.getByRole("region", { name: "Le billet du blog" });
    expect(within(post).getByRole("img", { name: "Un panier de courges" })).toBeInTheDocument();
    expect(
      within(post).getByRole("link", {
        name: /^Lire la suite\s?: Retour sur notre dernière récolte$/,
      }),
    ).toHaveAttribute("href", "/hommesdeterre/blog/recolte");

    const distribution = screen.getByRole("region", { name: "Prochaine distribution" });
    expect(within(distribution).getByText("05/11")).toBeInTheDocument();
    expect(
      within(distribution).getByText("Jeudi 5 novembre, de 18:00 à 19:30", { exact: false }),
    ).toBeInTheDocument();
    expect(within(distribution).getByRole("link", { name: "Rejoindre l'AMAP" })).toHaveAttribute(
      "href",
      "/hommesdeterre/adherer",
    );

    const producers = screen.getByRole("region", { name: "Les producteurs" });
    const cards = within(producers).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).getByText("Légumes")).toBeInTheDocument();
    expect(within(cards[0]!).getByText("2 km")).toBeInTheDocument();
    expect(
      within(cards[0]!).getByRole("heading", { level: 3, name: "La ferme de la Mimarnel" }),
    ).toBeInTheDocument();
    // Sans catégorie ni distance, la carte reste lisible.
    expect(within(cards[1]!).queryByText(/km$/)).not.toBeInTheDocument();
  });

  it("reprend le nom de l'AMAP et le résumé quand le bandeau n'a pas de texte", () => {
    renderHome();
    expect(
      screen.getByRole("heading", { level: 1, name: "AMAP de Cambremer" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Des paniers locaux.")).toBeInTheDocument();
  });

  it("n'affiche pas les sections masquées, mais garde le titre de la page", () => {
    renderHome({
      hero: { ...DEFAULT_HOME_SECTIONS.hero, visible: false },
      featuredPost: { visible: false },
      nextDistribution: { visible: false },
      producers: { visible: false },
    });
    expect(
      screen.getByRole("heading", { level: 1, name: "AMAP de Cambremer" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Des paniers locaux.")).not.toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("sans billet, sans producteur ni distribution : rien de vide, une date bientôt annoncée", () => {
    renderHome(DEFAULT_HOME_SECTIONS, { producers: [], nextDistribution: null, latestPost: null });
    expect(screen.queryByRole("region", { name: "Le billet du blog" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Les producteurs" })).not.toBeInTheDocument();
    const distribution = screen.getByRole("region", { name: "Prochaine distribution" });
    expect(
      within(distribution).getByText("La prochaine date sera bientôt annoncée."),
    ).toBeInTheDocument();
    expect(within(distribution).getByRole("link", { name: /Rejoindre/ })).toBeInTheDocument();
  });
});
