import { describe, expect, it } from "vitest";

import {
  checkHomeSections,
  cleanHomeSections,
  DEFAULT_HOME_SECTIONS,
  heroTexts,
  readHomeSections,
  type HomeSections,
} from "./home-sections";

const STORAGE = "https://stockage.example.org/pomme/";

const withHero = (hero: Partial<HomeSections["hero"]>): HomeSections => ({
  ...DEFAULT_HOME_SECTIONS,
  hero: { ...DEFAULT_HOME_SECTIONS.hero, ...hero },
});

describe("lecture des sections enregistrées", () => {
  it("affiche tout par défaut, pour un accueil créé avant les sections", () => {
    expect(readHomeSections({})).toEqual(DEFAULT_HOME_SECTIONS);
    expect(readHomeSections(null)).toEqual(DEFAULT_HOME_SECTIONS);
    expect(readHomeSections([])).toEqual(DEFAULT_HOME_SECTIONS);
  });

  it("garde ce qui est saisi et remplace ce qui n'a pas le bon type", () => {
    const sections = readHomeSections({
      hero: { visible: false, title: "Ceci n'est pas une carotte", subtitle: 3, imageUrl: "" },
      featuredPost: { visible: false },
      nextDistribution: "oui",
      producers: { visible: "non" },
    });
    expect(sections.hero).toEqual({
      visible: false,
      title: "Ceci n'est pas une carotte",
      subtitle: "",
      imageUrl: null,
      imageAlt: "",
    });
    expect(sections.featuredPost.visible).toBe(false);
    expect(sections.nextDistribution.visible).toBe(true);
    expect(sections.producers.visible).toBe(true);
  });
});

describe("contrôle des sections saisies", () => {
  it("accepte un bandeau complet avec une illustration du stockage", () => {
    const sections = withHero({
      title: "Ceci n'est pas une carotte",
      subtitle: "C'est un témoin de relais.",
      imageUrl: `${STORAGE}pages/carotte.webp`,
    });
    expect(checkHomeSections(sections, STORAGE)).toEqual([]);
  });

  it("refuse des textes trop longs", () => {
    const sections = withHero({
      title: "t".repeat(81),
      subtitle: "s".repeat(301),
      imageUrl: `${STORAGE}x.webp`,
      imageAlt: "a".repeat(151),
    });
    expect(checkHomeSections(sections, STORAGE)).toEqual([
      { field: "heroTitle", problem: "too_long" },
      { field: "heroSubtitle", problem: "too_long" },
      { field: "heroImageAlt", problem: "too_long" },
    ]);
  });

  it("refuse une illustration venue d'ailleurs, ou quand le stockage n'est pas configuré", () => {
    const sections = withHero({ imageUrl: "https://ailleurs.example.com/carotte.png" });
    expect(checkHomeSections(sections, STORAGE)).toEqual([
      { field: "heroImageUrl", problem: "invalid" },
    ]);
    expect(checkHomeSections(withHero({ imageUrl: `${STORAGE}x.webp` }), null)).toEqual([
      { field: "heroImageUrl", problem: "invalid" },
    ]);
  });
});

describe("préparation et affichage du bandeau", () => {
  it("retire les espaces, et le texte alternatif d'une illustration retirée", () => {
    const cleaned = cleanHomeSections(
      withHero({ title: "  Titre ", subtitle: " Sous-titre ", imageAlt: "Une carotte" }),
    );
    expect(cleaned.hero).toMatchObject({ title: "Titre", subtitle: "Sous-titre", imageAlt: "" });
    const kept = cleanHomeSections(
      withHero({ imageUrl: `${STORAGE}x.webp`, imageAlt: " Carotte " }),
    );
    expect(kept.hero.imageAlt).toBe("Carotte");
  });

  it("reprend le nom de l'AMAP et le résumé quand le bandeau n'a pas de texte", () => {
    const fallback = { amapName: "AMAP de Cambremer", summary: " Des paniers locaux. " };
    expect(heroTexts(DEFAULT_HOME_SECTIONS.hero, fallback)).toEqual({
      title: "AMAP de Cambremer",
      subtitle: "Des paniers locaux.",
    });
    expect(
      heroTexts(
        withHero({ title: "Ceci n'est pas une carotte", subtitle: "Mais un témoin." }).hero,
        fallback,
      ),
    ).toEqual({ title: "Ceci n'est pas une carotte", subtitle: "Mais un témoin." });
  });
});
