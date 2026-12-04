import { describe, expect, it } from "vitest";

import { abbreviatedName, fullName } from "./person-name";

describe("abbreviatedName", () => {
  it("prénom et initiale du nom", () => {
    expect(abbreviatedName("Camille", "Durand")).toBe("Camille D.");
  });

  it("garde un prénom composé entier", () => {
    expect(abbreviatedName("Jean-Pierre", "Martin")).toBe("Jean-Pierre M.");
    expect(abbreviatedName("Marie  Anne ", "Lemoine")).toBe("Marie Anne L.");
  });

  it("nom composé : initiale du premier nom", () => {
    expect(abbreviatedName("Lou", "Durand-Martin")).toBe("Lou D.");
  });

  it("saute les particules en minuscules", () => {
    expect(abbreviatedName("Charles", "de Gaulle")).toBe("Charles G.");
    expect(abbreviatedName("Anne", "de la Fontaine")).toBe("Anne F.");
    expect(abbreviatedName("Charles", "d'Artagnan")).toBe("Charles A.");
    expect(abbreviatedName("Charles", "d’Artagnan")).toBe("Charles A.");
    expect(abbreviatedName("Vincent", "van Gogh")).toBe("Vincent G.");
  });

  it("garde une particule à majuscule, qui fait partie du nom", () => {
    expect(abbreviatedName("Yann", "Le Goff")).toBe("Yann L.");
    expect(abbreviatedName("Inès", "De Smet")).toBe("Inès D.");
  });

  it("un nom qui n'est qu'une particule reste un nom", () => {
    expect(abbreviatedName("Paul", "Le")).toBe("Paul L.");
  });

  it("initiale accentuée, mise en majuscule", () => {
    expect(abbreviatedName("Émilie", "Éluard")).toBe("Émilie É.");
    expect(abbreviatedName("Zoé", "œuvre")).toBe("Zoé Œ.");
    expect(abbreviatedName("Léa", "écolier")).toBe("Léa É.");
  });

  it("nom absent ou sans lettre : le prénom seul", () => {
    expect(abbreviatedName("Camille", "")).toBe("Camille");
    expect(abbreviatedName("Camille", "   ")).toBe("Camille");
    expect(abbreviatedName("Camille", "-")).toBe("Camille");
  });

  it("prénom absent : le nom", () => {
    expect(abbreviatedName("", "Durand")).toBe("Durand");
    expect(abbreviatedName("", "")).toBe("");
  });
});

describe("fullName", () => {
  it("prénom et nom, sans espaces en trop", () => {
    expect(fullName(" Camille ", "Durand")).toBe("Camille Durand");
    expect(fullName("Camille", "")).toBe("Camille");
    expect(fullName("", "Durand")).toBe("Durand");
  });
});
