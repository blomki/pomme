import { describe, expect, it } from "vitest";

import {
  calendarDate,
  DEFAULT_HOME_SECTIONS,
  heroTexts,
  HOME_SECTION_LIMITS,
  parseHomeSections,
  readHomeSections,
} from "./home-sections";

const ORIGIN = "https://fichiers.example.org/pomme/";

describe("parseHomeSections", () => {
  it("garde le contenu du bandeau, nettoyé, et la visibilité de chaque section", () => {
    const result = parseHomeSections(
      {
        hero: {
          visible: true,
          title: "  Ceci n'est pas une carotte ",
          subtitle: "Un témoin de relais.",
          imageUrl: `${ORIGIN}pages/carotte.webp`,
          imageAlt: " Une carotte ",
        },
        latestPost: { visible: false },
        nextDistribution: { visible: true },
        producers: { visible: false },
      },
      ORIGIN,
    );
    expect(result).toEqual({
      sections: {
        hero: {
          visible: true,
          title: "Ceci n'est pas une carotte",
          subtitle: "Un témoin de relais.",
          imageUrl: `${ORIGIN}pages/carotte.webp`,
          imageAlt: "Une carotte",
        },
        latestPost: { visible: false },
        nextDistribution: { visible: true },
        producers: { visible: false },
      },
    });
  });

  it("affiche par défaut une section absente ou mal formée", () => {
    expect(parseHomeSections({}, ORIGIN)).toEqual({ sections: DEFAULT_HOME_SECTIONS });
    expect(parseHomeSections("n'importe quoi", null)).toEqual({ sections: DEFAULT_HOME_SECTIONS });
  });

  it("refuse les textes trop longs", () => {
    const long = (n: number) => "a".repeat(n + 1);
    expect(
      parseHomeSections(
        {
          hero: {
            title: long(HOME_SECTION_LIMITS.title),
            subtitle: long(HOME_SECTION_LIMITS.subtitle),
            imageUrl: `${ORIGIN}x.webp`,
            imageAlt: long(HOME_SECTION_LIMITS.imageAlt),
          },
        },
        ORIGIN,
      ),
    ).toEqual({
      problems: [
        { field: "heroTitle", problem: "too_long" },
        { field: "heroSubtitle", problem: "too_long" },
        { field: "heroImageAlt", problem: "too_long" },
      ],
    });
  });

  it("refuse une illustration qui ne vient pas du stockage de Pomme", () => {
    expect(
      parseHomeSections({ hero: { imageUrl: "https://ailleurs.example.com/x.png" } }, ORIGIN),
    ).toEqual({ problems: [{ field: "heroImageUrl", problem: "invalid" }] });
    // Stockage non configuré : aucune illustration possible.
    expect(parseHomeSections({ hero: { imageUrl: `${ORIGIN}x.webp` } }, null)).toEqual({
      problems: [{ field: "heroImageUrl", problem: "invalid" }],
    });
  });

  it("oublie le texte alternatif sans illustration", () => {
    const result = parseHomeSections({ hero: { imageAlt: "Une carotte" } }, ORIGIN);
    expect("sections" in result && result.sections.hero.imageAlt).toBe("");
  });
});

describe("readHomeSections", () => {
  it("donne les valeurs par défaut à une page jamais réglée", () => {
    expect(readHomeSections(null)).toEqual(DEFAULT_HOME_SECTIONS);
  });

  it("complète ce qui manque sans rien refuser", () => {
    const sections = readHomeSections({
      hero: { title: "Bonjour" },
      producers: { visible: false },
    });
    expect(sections.hero).toEqual({
      visible: true,
      title: "Bonjour",
      subtitle: "",
      imageUrl: null,
      imageAlt: "",
    });
    expect(sections.producers.visible).toBe(false);
    expect(sections.latestPost.visible).toBe(true);
  });
});

describe("heroTexts", () => {
  const fallback = { amapName: "AMAP de Cambremer", summary: " Des paniers chaque jeudi. " };

  it("reprend le nom de l'AMAP et le résumé quand le bandeau est vide", () => {
    expect(heroTexts(DEFAULT_HOME_SECTIONS.hero, fallback)).toEqual({
      title: "AMAP de Cambremer",
      subtitle: "Des paniers chaque jeudi.",
    });
  });

  it("sans résumé, reprend le début de l'ancien texte de l'accueil", () => {
    const text = "Un témoin de relais. ".repeat(30);
    const { subtitle } = heroTexts(DEFAULT_HOME_SECTIONS.hero, {
      amapName: "AMAP",
      summary: "",
      text,
    });
    expect(subtitle.length).toBe(HOME_SECTION_LIMITS.subtitle);
    expect(subtitle.endsWith("…")).toBe(true);
    expect(
      heroTexts(DEFAULT_HOME_SECTIONS.hero, { amapName: "AMAP", summary: "", text: "Court." })
        .subtitle,
    ).toBe("Court.");
  });

  it("préfère les textes saisis", () => {
    expect(
      heroTexts(
        { ...DEFAULT_HOME_SECTIONS.hero, title: "Titre", subtitle: "Sous-titre" },
        fallback,
      ),
    ).toEqual({ title: "Titre", subtitle: "Sous-titre" });
  });
});

describe("calendarDate", () => {
  it("écrit le jour et le mois sur deux chiffres", () => {
    expect(calendarDate("2026-11-05")).toBe("05/11");
    expect(calendarDate("2026-12-24")).toBe("24/12");
  });
});
