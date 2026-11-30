import { describe, expect, it } from "vitest";

import { householdTabFromSlug, householdTabs } from "./household-tabs";

describe("householdTabs", () => {
  it("propose les quatre onglets pour un foyer actif", () => {
    expect(householdTabs({ archived: false, anonymized: false })).toEqual([
      "members",
      "membership",
      "order",
      "privacy",
    ]);
  });

  it("retire la commande du mois pour un foyer archivé", () => {
    expect(householdTabs({ archived: true, anonymized: false })).toEqual([
      "members",
      "membership",
      "privacy",
    ]);
  });

  it("ne garde que les membres pour un foyer anonymisé", () => {
    expect(householdTabs({ archived: true, anonymized: true })).toEqual(["members"]);
  });
});

describe("householdTabFromSlug", () => {
  const all = householdTabs({ archived: false, anonymized: false });

  it("lit l'onglet demandé", () => {
    expect(householdTabFromSlug("adhesion", all)).toBe("membership");
    expect(householdTabFromSlug("commande", all)).toBe("order");
    expect(householdTabFromSlug("donnees", all)).toBe("privacy");
    expect(householdTabFromSlug("membres", all)).toBe("members");
  });

  it("revient aux membres sans onglet, pour un onglet inconnu ou non proposé", () => {
    expect(householdTabFromSlug(undefined, all)).toBe("members");
    expect(householdTabFromSlug("toString", all)).toBe("members");
    expect(householdTabFromSlug("commande", ["members", "membership", "privacy"])).toBe("members");
  });
});
