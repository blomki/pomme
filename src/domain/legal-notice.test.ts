import { describe, expect, it } from "vitest";

import { defaultLegalNotice, hasPlaceholders, HOST } from "./legal-notice";
import { cleanRichText, richTextPlain, toEditorJson, type RichDoc } from "./pages";

describe("defaultLegalNotice", () => {
  it("reprend le nom et l'adresse de contact de l'AMAP", () => {
    const doc = defaultLegalNotice({ name: " Hommes de terre ", contactEmail: "amap@example.org" });
    const plain = richTextPlain(doc);
    expect(plain).toContain("édité par Hommes de terre,");
    expect(plain).toContain("Contact : amap@example.org.");
    expect(plain).not.toContain("adresse email de contact");
    expect(JSON.stringify(doc)).toContain('"href":"mailto:amap@example.org"');
  });

  it("donne l'hébergeur et les rubriques obligatoires", () => {
    const doc = defaultLegalNotice({ name: "Les Pommiers", contactEmail: null });
    const headings = doc.content.flatMap((b) =>
      b.type === "heading" ? b.content.map((i) => (i.type === "text" ? i.text : "")) : [],
    );
    expect(headings).toEqual([
      "Éditeur du site",
      "Hébergement",
      "Vos données personnelles",
      "Contenus",
    ]);
    expect(richTextPlain(doc)).toContain(`${HOST.name}, ${HOST.address}`);
    expect(richTextPlain(doc)).toContain("CNIL");
  });

  it("laisse à compléter l'adresse de contact absente", () => {
    const plain = richTextPlain(defaultLegalNotice({ name: "Les Pommiers", contactEmail: null }));
    expect(plain).toContain("Contact : [à compléter : adresse email de contact].");
  });

  it("passe le nettoyage du texte riche sans perte (liens permis)", () => {
    const doc = defaultLegalNotice({ name: "Les Pommiers", contactEmail: "amap@example.org" });
    expect(cleanRichText(toEditorJson(doc), null)).toEqual(doc);
  });
});

describe("hasPlaceholders", () => {
  it("trouve les passages à compléter du texte proposé", () => {
    expect(hasPlaceholders(defaultLegalNotice({ name: "A", contactEmail: "a@example.org" }))).toBe(
      true,
    );
  });

  it("trouve un passage coupé en morceaux (une partie en gras)", () => {
    const doc: RichDoc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "[à com", marks: [{ type: "bold" }] },
            { type: "text", text: "pléter : siège]" },
          ],
        },
      ],
    };
    expect(hasPlaceholders(doc)).toBe(true);
  });

  it("accepte un texte complété", () => {
    const doc: RichDoc = {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Siège : mairie." }] }],
    };
    expect(hasPlaceholders(doc)).toBe(false);
  });
});
