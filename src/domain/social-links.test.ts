import { describe, expect, it } from "vitest";

import { checkSocialLinks, isSocialLink, visibleSocialLinks } from "./social-links";

describe("adresses des réseaux sociaux", () => {
  it("accepte une adresse https du réseau, sous-domaines compris", () => {
    expect(isSocialLink("facebook", "https://www.facebook.com/amap.cambremer")).toBe(true);
    expect(isSocialLink("facebook", "https://fb.me/amap")).toBe(true);
    expect(isSocialLink("instagram", "https://instagram.com/amap")).toBe(true);
    expect(isSocialLink("youtube", "https://youtu.be/abc")).toBe(true);
    expect(isSocialLink("youtube", "https://m.youtube.com/@amap")).toBe(true);
  });

  it("refuse http, un autre réseau, un domaine qui imite et une adresse mal formée", () => {
    expect(isSocialLink("facebook", "http://www.facebook.com/amap")).toBe(false);
    expect(isSocialLink("facebook", "https://instagram.com/amap")).toBe(false);
    expect(isSocialLink("facebook", "https://facebook.com.exemple.org/amap")).toBe(false);
    expect(isSocialLink("facebook", "https://fakefacebook.com/amap")).toBe(false);
    expect(isSocialLink("facebook", "https://user:pass@facebook.com/amap")).toBe(false);
    expect(isSocialLink("facebook", "https://facebook.com:8443/amap")).toBe(false);
    expect(isSocialLink("facebook", "javascript:alert(1)")).toBe(false);
    expect(isSocialLink("facebook", "facebook.com/amap")).toBe(false);
    expect(isSocialLink("facebook", `https://facebook.com/${"a".repeat(300)}`)).toBe(false);
  });

  it("garde les adresses valables, ignore les vides, signale les autres", () => {
    expect(
      checkSocialLinks({
        facebook: " https://www.facebook.com/amap ",
        instagram: "",
        youtube: "https://ailleurs.example.org",
      }),
    ).toEqual({
      links: { facebook: "https://www.facebook.com/amap" },
      problems: [{ field: "youtube", problem: "invalid" }],
    });
  });

  it("n'affiche que les adresses valables, dans l'ordre des réseaux", () => {
    expect(
      visibleSocialLinks({
        youtube: "https://youtube.com/@amap",
        facebook: "https://facebook.com/amap",
        instagram: "http://instagram.com/amap",
      }),
    ).toEqual([
      { network: "facebook", url: "https://facebook.com/amap" },
      { network: "youtube", url: "https://youtube.com/@amap" },
    ]);
    expect(visibleSocialLinks(null)).toEqual([]);
    expect(visibleSocialLinks({ facebook: 3 })).toEqual([]);
  });
});
