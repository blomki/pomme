import { describe, expect, it } from "vitest";

import { buildSeedData } from "./data";
import { aliasEmail, aliasSeedEmails, parseEmailAlias } from "./email-alias";

// Adresse d'exemple seulement : aucune adresse réelle dans le dépôt (fiche #157).
const ALIAS = "boite@exemple.test";

describe("alias des emails fictifs (#157)", () => {
  it("redirige une adresse fictive vers une sous-adresse de l'alias, points changés en tirets", () => {
    expect(aliasEmail("admin.demo@example.org", ALIAS)).toBe("boite+admin-demo@exemple.test");
    expect(aliasEmail("Alix.Exemple@example.org", ALIAS)).toBe("boite+alix-exemple@exemple.test");
    expect(aliasEmail("ruches-du-vallon@example.org", ALIAS)).toBe(
      "boite+ruches-du-vallon@exemple.test",
    );
  });

  it("laisse les autres adresses et les textes tels quels", () => {
    expect(aliasEmail("quelqu.un@exemple.test", ALIAS)).toBe("quelqu.un@exemple.test");
    expect(aliasEmail("Écrire à admin.demo@example.org", ALIAS)).toBe(
      "Écrire à admin.demo@example.org",
    );
  });

  it("reconnaît un alias bien formé", () => {
    expect(parseEmailAlias(" boite@exemple.test ")).toEqual({
      local: "boite",
      domain: "exemple.test",
    });
    expect(parseEmailAlias("pas-une-adresse")).toBeNull();
    expect(parseEmailAlias("boite+deja@exemple.test")).toBeNull();
  });

  it("sans alias, le jeu de données est identique", () => {
    const data = buildSeedData(new Date("2026-11-18T10:00:00Z"));
    expect(aliasSeedEmails(data, undefined)).toBe(data);
    expect(aliasSeedEmails(data, " ")).toBe(data);
  });

  it("avec alias, toutes les adresses fictives sont redirigées, le reste ne change pas", () => {
    const data = buildSeedData(new Date("2026-11-18T10:00:00Z"));
    const aliased = aliasSeedEmails(data, ALIAS);
    const all = JSON.stringify(aliased);
    expect(all).not.toMatch(/"[^"\s]+@example\.org"/);
    expect(aliased.users.find((u) => u.email === "boite+admin-demo@exemple.test")).toBeDefined();
    expect(aliased.users.map((u) => u.id)).toEqual(data.users.map((u) => u.id));
    expect(aliased.users).toHaveLength(data.users.length);
    // Dates et identifiants intacts.
    expect(aliased.orderPeriods[0]?.opensAt).toBeInstanceOf(Date);
    expect(new Set(aliased.users.map((u) => u.email)).size).toBe(aliased.users.length);
  });

  it("refuse un alias mal formé", () => {
    const data = buildSeedData(new Date("2026-11-18T10:00:00Z"));
    expect(() => aliasSeedEmails(data, "boite")).toThrow(/SEED_EMAIL_ALIAS/);
  });
});
