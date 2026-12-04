import { describe, expect, it } from "vitest";

import {
  bannerGroupFor,
  bannerVisualFor,
  isBannerGroup,
  isIconId,
  readBannerVisual,
  storedImageUrl,
} from "./banner-images";

describe("bannerGroupFor", () => {
  it.each([
    ["/hommesdeterre/admin", "dashboard"],
    ["/hommesdeterre/referent", "dashboard"],
    ["/hommesdeterre/admin/reglages", "dashboard"],
    ["/hommesdeterre/admin/reprise", "dashboard"],
    // La commande du mois vient du tableau de bord : même image (ADR 0051).
    ["/hommesdeterre/admin/commandes", "dashboard"],
    ["/hommesdeterre/admin/foyers/0193", "households"],
    ["/hommesdeterre/admin/producteurs/nouveau", "producers"],
    ["/hommesdeterre/referent/catalogue", "producers"],
    ["/hommesdeterre/referent/bons-de-commande/corriger/a/b", "producers"],
    ["/hommesdeterre/admin/distributions", "planning"],
    ["/hommesdeterre/admin/permanences/editeur", "planning"],
    ["/hommesdeterre/admin/cheques", "money"],
    ["/hommesdeterre/referent/avoirs", "money"],
    ["/hommesdeterre/admin/signalements", "money"],
    ["/hommesdeterre/admin/emails", "communication"],
    ["/hommesdeterre/admin/pages/nouvelle", "communication"],
    ["/hommesdeterre/admin/ecran-a-venir", "dashboard"],
    ["/hommesdeterre/admin/constructor", "dashboard"],
    ["/hommesdeterre/admin/foyers?onglet=demandes", "households"],
  ])("%s → %s", (path, group) => {
    expect(bannerGroupFor(path)).toBe(group);
  });

  it("ignore les autres espaces", () => {
    expect(bannerGroupFor("/hommesdeterre/famille")).toBeNull();
    expect(bannerGroupFor("/plateforme/comptes")).toBeNull();
    expect(bannerGroupFor("/hommesdeterre/administration")).toBeNull();
  });
});

describe("bannerVisualFor", () => {
  const visuals = { households: "foyers", planning: "icône" };

  it("prend le visuel de la famille, sinon le logo, sinon rien", () => {
    expect(bannerVisualFor("/a/admin/foyers", visuals, "logo")).toBe("foyers");
    expect(bannerVisualFor("/a/admin/permanences", visuals, "logo")).toBe("icône");
    expect(bannerVisualFor("/a/admin/cheques", visuals, "logo")).toBe("logo");
    expect(bannerVisualFor("/a/admin/cheques", visuals, null)).toBeNull();
  });
});

describe("readBannerVisual (#198)", () => {
  it("une simple adresse est une image (valeurs déjà enregistrées)", () => {
    expect(readBannerVisual("https://f/a.webp")).toEqual({
      kind: "image",
      url: "https://f/a.webp",
    });
    expect(readBannerVisual("")).toBeNull();
  });

  it("lit une icône valable, ignore le reste", () => {
    expect(readBannerVisual({ icon: "material-symbols:nutrition" })).toEqual({
      kind: "icon",
      icon: "material-symbols:nutrition",
    });
    expect(readBannerVisual({ icon: "mdi:home" })).toBeNull();
    expect(readBannerVisual({ url: "x" })).toBeNull();
    expect(readBannerVisual(null)).toBeNull();
  });

  it("donne l'adresse d'une image enregistrée, pas d'une icône", () => {
    expect(storedImageUrl("https://f/a.webp")).toBe("https://f/a.webp");
    expect(storedImageUrl({ icon: "material-symbols:home" })).toBeNull();
    expect(storedImageUrl(undefined)).toBeNull();
  });
});

describe("isIconId (#198)", () => {
  it.each([
    "material-symbols:home",
    "material-symbols:egg-alt-outline",
    "material-symbols:counter-1",
  ])("accepte %s", (id) => expect(isIconId(id)).toBe(true));

  it.each([
    "mdi:home",
    "material-symbols:",
    "material-symbols:Home",
    "material-symbols:home--x",
    "material-symbols:../etc",
    `material-symbols:${"a".repeat(80)}`,
    42,
  ])("refuse %s", (id) => expect(isIconId(id)).toBe(false));
});

describe("isBannerGroup", () => {
  it("reconnaît les familles, et seulement elles", () => {
    expect(isBannerGroup("money")).toBe(true);
    expect(isBannerGroup("logo")).toBe(false);
    expect(isBannerGroup(undefined)).toBe(false);
  });
});
