import { describe, expect, it } from "vitest";

import {
  checkSocialLink,
  MAX_SOCIAL_LINK_LENGTH,
  parseSocialLinks,
  visibleSocialLinks,
} from "./social-links";

describe("checkSocialLink", () => {
  it("accepte une adresse https du réseau, sous-domaines compris", () => {
    expect(checkSocialLink("facebook", "https://www.facebook.com/amap.cambremer")).toBeNull();
    expect(checkSocialLink("facebook", "https://fb.com/amap")).toBeNull();
    expect(checkSocialLink("instagram", "https://instagram.com/amap_cambremer/")).toBeNull();
    expect(checkSocialLink("youtube", "https://www.youtube.com/@amap")).toBeNull();
    expect(checkSocialLink("youtube", "https://youtu.be/abc123")).toBeNull();
  });

  it("refuse http, une adresse mal formée ou avec identifiants", () => {
    expect(checkSocialLink("facebook", "http://www.facebook.com/amap")).toBe("not_https");
    expect(checkSocialLink("facebook", "facebook.com/amap")).toBe("invalid");
    expect(checkSocialLink("facebook", "https://moi:secret@facebook.com/amap")).toBe("invalid");
    expect(checkSocialLink("instagram", "javascript:alert(1)")).toBe("not_https");
  });

  it("refuse un autre domaine, même s'il ressemble à celui du réseau", () => {
    expect(checkSocialLink("facebook", "https://instagram.com/amap")).toBe("wrong_domain");
    expect(checkSocialLink("facebook", "https://facebook.com.pirate.example/amap")).toBe(
      "wrong_domain",
    );
    expect(checkSocialLink("youtube", "https://notyoutube.com/amap")).toBe("wrong_domain");
  });

  it("refuse une adresse démesurée", () => {
    const long = `https://facebook.com/${"a".repeat(MAX_SOCIAL_LINK_LENGTH)}`;
    expect(checkSocialLink("facebook", long)).toBe("too_long");
  });
});

describe("parseSocialLinks", () => {
  it("garde les adresses valables, oublie les vides et les réseaux inconnus", () => {
    expect(
      parseSocialLinks({
        facebook: "  https://www.facebook.com/amap ",
        instagram: "",
        youtube: undefined,
        tiktok: "https://tiktok.com/@amap",
      }),
    ).toEqual({ links: { facebook: "https://www.facebook.com/amap" } });
  });

  it("signale chaque adresse refusée", () => {
    expect(
      parseSocialLinks({ facebook: "http://facebook.com/x", youtube: "https://vimeo.com/x" }),
    ).toEqual({
      problems: [
        { field: "facebook", problem: "not_https" },
        { field: "youtube", problem: "wrong_domain" },
      ],
    });
  });
});

describe("visibleSocialLinks", () => {
  it("rend les liens dans l'ordre des réseaux, sans les adresses invalides", () => {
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
  });
});
