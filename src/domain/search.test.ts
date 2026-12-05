import { describe, expect, it } from "vitest";

import { matchesSearch, searchKey } from "./search";

describe("searchKey", () => {
  it("retire majuscules, accents et espaces en trop", () => {
    expect(searchKey("  Élodie   LÉGER ")).toBe("elodie leger");
    expect(searchKey("Cœur de bœuf")).toBe("coeur de boeuf");
  });
});

describe("matchesSearch", () => {
  it("trouve sans tenir compte des majuscules ni des accents", () => {
    expect(matchesSearch("Élodie Léger (Foyer Léger)", "elodie")).toBe(true);
    expect(matchesSearch("Élodie Léger", "LEGER")).toBe(true);
  });

  it("chaque mot tapé doit figurer, dans n'importe quel ordre", () => {
    expect(matchesSearch("Camille Durand", "dur cam")).toBe(true);
    expect(matchesSearch("Camille Durand", "cam martin")).toBe(false);
  });

  it("une saisie vide correspond à tout", () => {
    expect(matchesSearch("Camille Durand", "  ")).toBe(true);
  });
});
