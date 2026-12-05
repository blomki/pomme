import { describe, expect, it } from "vitest";

import { formSnapshot } from "./form-snapshot";

describe("formSnapshot", () => {
  it("donne la même empreinte quel que soit l'ordre des clés", () => {
    expect(formSnapshot({ a: 1, b: "x" })).toBe(formSnapshot({ b: "x", a: 1 }));
  });

  it("distingue deux valeurs différentes", () => {
    expect(formSnapshot({ name: "Ferme" })).not.toBe(formSnapshot({ name: "Ferme " }));
    expect(formSnapshot([1, 2])).not.toBe(formSnapshot([2, 1]));
  });

  it("ignore l'ordre d'un ensemble, mais pas son contenu", () => {
    expect(formSnapshot(new Set(["b", "a"]))).toBe(formSnapshot(new Set(["a", "b"])));
    expect(formSnapshot(new Set(["a"]))).not.toBe(formSnapshot(new Set(["a", "b"])));
  });

  it("lit les tables (Map) et les dates", () => {
    expect(formSnapshot(new Map([["x", 1]]))).toBe(formSnapshot({ x: 1 }));
    expect(formSnapshot({ on: new Date("2026-12-05T10:00:00Z") })).toBe(
      formSnapshot({ on: "2026-12-05T10:00:00.000Z" }),
    );
  });

  it("confond une clé à undefined avec une clé absente", () => {
    expect(formSnapshot({ a: 1, b: undefined })).toBe(formSnapshot({ a: 1 }));
  });
});
