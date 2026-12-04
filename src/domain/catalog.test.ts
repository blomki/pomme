import { describe, expect, it } from "vitest";

import {
  duplicateNames,
  formatEuros,
  isCatalogReadOnly,
  normalizeProductName,
  parsePriceCents,
  priceInput,
  publishDeadline,
  nextRemovedFrom,
  productMonthState,
  publishProblem,
  sameProductName,
  startingPrice,
  availabilityForWeeks,
  availableWeeks,
} from "./catalog";

describe("parsePriceCents", () => {
  it.each([
    ["4,00", 400],
    ["4", 400],
    ["7.5", 750],
    ["7,5", 750],
    ["0,01", 1],
    ["12,50 €", 1250],
    [" 1 250,00 ", 125000],
    ["10000", 1000000],
  ])("lit « %s » : %i centimes", (input, cents) => {
    expect(parsePriceCents(input)).toBe(cents);
  });

  it.each(["", "0", "0,00", "-4", "4,005", "abc", "4,0,0", "10000,01"])(
    "refuse « %s »",
    (input) => {
      expect(parsePriceCents(input)).toBeNull();
    },
  );

  it("ne fait jamais d'arrondi de nombre à virgule", () => {
    // 0,29 × 100 vaut 28,999… en virgule flottante : le calcul se fait sur les chiffres.
    expect(parsePriceCents("0,29")).toBe(29);
    expect(parsePriceCents("1,15")).toBe(115);
  });
});

describe("affichage", () => {
  it("affiche un prix en euros, à la française", () => {
    expect(formatEuros(750).replace(/\s/g, " ")).toBe("7,50 €");
  });

  it("prépare un prix pour un champ de saisie", () => {
    expect(priceInput(750)).toBe("7,50");
    expect(priceInput(400)).toBe("4,00");
  });
});

describe("noms de produit", () => {
  it("retire les espaces en trop", () => {
    expect(normalizeProductName("  Œufs,   boîte de 6 ")).toBe("Œufs, boîte de 6");
  });

  it("compare sans tenir compte des majuscules ni des espaces", () => {
    expect(sameProductName("Œufs, boîte de 6", " œufs,  BOÎTE de 6")).toBe(true);
    expect(sameProductName("Œufs, boîte de 6", "Œufs, boîte de 12")).toBe(false);
  });

  it("repère les noms en double parmi les produits proposés seulement", () => {
    expect(
      duplicateNames([
        { name: "Œufs, boîte de 6", removed: false },
        { name: "œufs, boîte de 6", removed: false },
        { name: "Miel", removed: false },
        { name: "Miel", removed: true },
      ]),
    ).toEqual(["Œufs, boîte de 6"]);
  });
});

describe("isCatalogReadOnly", () => {
  it("bloque un mois passé ou dont les commandes sont clôturées", () => {
    const base = { currentMonth: "2026-11", ordersClosed: false };
    expect(isCatalogReadOnly({ ...base, month: "2026-12" })).toBe(false);
    expect(isCatalogReadOnly({ ...base, month: "2026-11" })).toBe(false);
    expect(isCatalogReadOnly({ ...base, month: "2026-10" })).toBe(true);
    expect(isCatalogReadOnly({ ...base, month: "2026-12", ordersClosed: true })).toBe(true);
  });
});

describe("publishProblem", () => {
  const line = (name: string, available: string[], removed = false) => ({
    name,
    available,
    removed,
  });

  it("accepte un catalogue dont chaque produit proposé a au moins une semaine", () => {
    expect(publishProblem([line("Pain", ["d1"]), line("Brioche", [], true)])).toBeNull();
  });

  it("refuse un catalogue sans produit proposé", () => {
    expect(publishProblem([])).toEqual({ kind: "empty" });
    expect(publishProblem([line("Pain", ["d1"], true)])).toEqual({ kind: "empty" });
  });

  it("ignore un produit sans prix : affiché mais non proposé (#190)", () => {
    expect(
      publishProblem([{ ...line("Pain", ["d1"]) }, { ...line("Confiture", []), priceCents: null }]),
    ).toBeNull();
    expect(publishProblem([{ ...line("Confiture", []), priceCents: null }])).toEqual({
      kind: "empty",
    });
  });

  it("nomme les produits disponibles à aucune semaine", () => {
    expect(publishProblem([line("Pain", []), line("Miel", ["d1"]), line("Œufs", [])])).toEqual({
      kind: "no_week",
      names: ["Pain", "Œufs"],
    });
  });
});

describe("publishDeadline", () => {
  it("tombe trois jours avant l'ouverture, en changeant de mois si besoin", () => {
    expect(publishDeadline("2026-11-15")).toBe("2026-11-12");
    expect(publishDeadline("2026-12-02")).toBe("2026-11-29");
  });
});

describe("reprise des disponibilités par semaine (#163)", () => {
  const november = [{ id: "n5" }, { id: "n12" }, { id: "n19" }, { id: "n26" }];
  const december = [
    { id: "d3", isOpen: true },
    { id: "d10", isOpen: true },
    { id: "d17", isOpen: false },
    { id: "d24", isOpen: true },
    { id: "d31", isOpen: true },
  ];

  it("donne les rangs des semaines cochées", () => {
    expect(availableWeeks(["n5", "n19"], november)).toEqual([0, 2]);
    expect(availableWeeks([], november)).toEqual([]);
  });

  it("coche les mêmes semaines, jamais une distribution fermée ni une 5ᵉ semaine sans équivalent", () => {
    // Semaine 1 cochée, semaine 2 décochée…
    expect(availabilityForWeeks([0], december)).toEqual(["d3"]);
    // La 3ᵉ distribution de décembre est fermée.
    expect(availabilityForWeeks([0, 1, 2, 3], december)).toEqual(["d3", "d10", "d24"]);
    // Novembre n'avait que 4 semaines : la 5ᵉ de décembre reste décochée.
    expect(
      availabilityForWeeks(availableWeeks(["n5", "n12", "n19", "n26"], november), december),
    ).not.toContain("d31");
    expect(availabilityForWeeks([], december)).toEqual([]);
  });
});

describe("productMonthState (#190)", () => {
  const archivedAt = new Date("2026-11-20T10:00:00Z");

  it("archivé dans l'AMAP : archivé, quel que soit le catalogue du mois", () => {
    expect(
      productMonthState("2026-12", { removedAt: null }, { removedFrom: null, archivedAt }),
    ).toEqual({ removed: true, archived: true });
  });

  it("le catalogue enregistré du mois fait foi", () => {
    expect(
      productMonthState(
        "2026-12",
        { removedAt: null },
        { removedFrom: "2026-11-01", archivedAt: null },
      ),
    ).toEqual({ removed: false, archived: false });
    expect(productMonthState("2026-12", { removedAt: archivedAt }, null)).toEqual({
      removed: true,
      archived: false,
    });
  });

  it("sans catalogue : retiré à partir de ce mois ou d'avant, pas d'un mois suivant", () => {
    const from = (removedFrom: string | null) => ({ removedFrom, archivedAt: null });
    expect(productMonthState("2026-12", null, from("2026-12-01")).removed).toBe(true);
    expect(productMonthState("2027-02", null, from("2026-12-01")).removed).toBe(true);
    expect(productMonthState("2026-11", null, from("2026-12-01")).removed).toBe(false);
    expect(productMonthState("2026-12", null, from(null)).removed).toBe(false);
    expect(productMonthState("2026-12", null, null)).toEqual({ removed: false, archived: false });
  });
});

describe("nextRemovedFrom (#190)", () => {
  it("un retrait vaut à partir du mois enregistré, un retrait plus ancien reste", () => {
    expect(nextRemovedFrom(null, "2026-12", true)).toBe("2026-12-01");
    expect(nextRemovedFrom("2026-10-01", "2026-12", true)).toBe("2026-10-01");
    expect(nextRemovedFrom("2027-01-01", "2026-12", true)).toBe("2026-12-01");
  });

  it("remis en ligne : plus de retrait", () => {
    expect(nextRemovedFrom("2026-10-01", "2026-12", false)).toBeNull();
  });
});

describe("startingPrice (#190)", () => {
  it("le prix du mois, sinon le prix de départ de l'AMAP, sinon rien", () => {
    expect(startingPrice({ priceCents: 450 }, { priceCents: 400 })).toBe(450);
    expect(startingPrice(null, { priceCents: 400 })).toBe(400);
    expect(startingPrice(null, { priceCents: null })).toBeNull();
    expect(startingPrice(null, null)).toBeNull();
  });
});
