import { describe, expect, it } from "vitest";

import { DEFAULT_PRODUCER_ILLUSTRATION, producerIllustration } from "./producer-illustration";

describe("producerIllustration (fiche #182)", () => {
  it("garde la photo du producteur quand il en a une", () => {
    expect(producerIllustration("https://x.example/p.webp", "https://x.example/d.webp")).toEqual({
      url: "https://x.example/p.webp",
      isDefault: false,
    });
  });

  it("prend le visuel par défaut de l'AMAP pour un producteur sans photo", () => {
    expect(producerIllustration(null, "https://x.example/d.webp")).toEqual({
      url: "https://x.example/d.webp",
      isDefault: true,
    });
  });

  it("prend le panier de Pomme quand l'AMAP n'a pas choisi de visuel", () => {
    expect(producerIllustration(null, null)).toEqual({
      url: DEFAULT_PRODUCER_ILLUSTRATION,
      isDefault: true,
    });
    expect(producerIllustration("", "")).toEqual({
      url: DEFAULT_PRODUCER_ILLUSTRATION,
      isDefault: true,
    });
  });
});
