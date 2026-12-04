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
      photoUrl: "/illustrations/producteur-par-defaut.webp",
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

const renderHome = (
  sections: HomeSections = DEFAULT_HOME_SECTIONS,
  data = home,
  signedIn = false,
) =>
  renderWithIntl(
    <PublicHomeView
      amap={amap}
      summary="Des paniers locaux."
      sections={sections}
      home={data}
      signedIn={signedIn}
    />,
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

  it("connecté : la pancarte n'invite plus à rejoindre l'AMAP (#185)", () => {
    renderHome(DEFAULT_HOME_SECTIONS, home, true);
    const distribution = screen.getByRole("region", { name: "Prochaine distribution" });
    expect(within(distribution).getByText("05/11")).toBeInTheDocument();
    expect(
      within(distribution).queryByRole("link", { name: "Rejoindre l'AMAP" }),
    ).not.toBeInTheDocument();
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
  it("dessine les décors en SVG, masqués aux technologies d'assistance (#182)", () => {
    const { container } = renderHome();
    const decors = container.querySelectorAll("svg[data-decor]");
    expect([...decors].map((svg) => svg.getAttribute("data-decor"))).toEqual(
      expect.arrayContaining(["bandeau-haut-gauche", "pied-gauche", "pied-droite"]),
    );
    for (const svg of container.querySelectorAll("svg")) {
      // Chaque dessin est caché (lui ou son conteneur) et ne prend jamais le focus.
      expect(svg.closest("[aria-hidden='true']")).not.toBeNull();
      expect(svg).toHaveAttribute("focusable", "false");
    }
    // Aucun dessin n'ajoute d'image ni de texte pour un lecteur d'écran.
    expect(screen.queryByRole("img", { name: /carotte/i })).not.toBeInTheDocument();
  });

  it("montre la carotte d'origine du bandeau, décorative (#201)", () => {
    const { container } = renderHome();
    const carrot = container.querySelector("img[data-decor='carotte']");
    expect(carrot).toHaveAttribute("src", "/illustrations/carrot.svg");
    // Alt vide et conteneur caché : ignorée par les lecteurs d'écran.
    expect(carrot).toHaveAttribute("alt", "");
    expect(carrot!.closest("[aria-hidden='true']")).not.toBeNull();
    expect(screen.queryByRole("img", { name: /carotte/i })).not.toBeInTheDocument();
  });

  it("remplace la carotte par l'illustration choisie par l'AMAP", () => {
    const { container } = renderHome({
      ...DEFAULT_HOME_SECTIONS,
      hero: {
        ...DEFAULT_HOME_SECTIONS.hero,
        imageUrl: "https://stockage.example.org/pages/pomme.webp",
        imageAlt: "Une pomme",
      },
    });
    expect(screen.getByRole("img", { name: "Une pomme" })).toBeInTheDocument();
    expect(container.querySelector("[data-decor='carotte']")).toBeNull();
  });

  it("montre le visuel reçu du serveur pour un producteur sans photo, comme décoration", () => {
    renderHome();
    const producers = screen.getByRole("region", { name: "Les producteurs" });
    const card = within(producers).getAllByRole("listitem")[1]!;
    const visual = card.querySelector("img");
    expect(visual).toHaveAttribute("src", "/illustrations/producteur-par-defaut.webp");
    expect(visual).toHaveAttribute("alt", "");
  });
});
