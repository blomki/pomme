import { describe, expect, it } from "vitest";

import { visuallyHidden } from "./visually-hidden";

// Dans le sx de MUI, width: 1 vaut 100 % et margin: -1 vaut -8 px (fiche #141) : les tailles
// doivent rester écrites en pixels.
describe("visuallyHidden", () => {
  it("garde un élément de 1 px, sans fraction ni unité d'espacement MUI", () => {
    expect(visuallyHidden).toMatchObject({
      position: "absolute",
      width: "1px",
      height: "1px",
      margin: "-1px",
      overflow: "hidden",
    });
  });
});
