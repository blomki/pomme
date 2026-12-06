import { describe, expect, it } from "vitest";

import { orderRecapEmail } from "./order-recap-email";

// Données fictives (fiche #166). Les montants ont une espace insécable avant « € » (formatEuros) :
// on la remplace par une espace simple pour comparer.
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const email = () =>
  orderRecapEmail({
    amap: { name: "AMAP d'essai", theme: null },
    firstName: "Camille",
    month: "décembre",
    cheques: [
      {
        producer: "Boulangerie des Trois Moulins",
        checkPayee: "EURL des Trois Moulins",
        amountCents: 500,
      },
      { producer: "Ferme de la Mimarnel", checkPayee: "Ferme de la Mimarnel", amountCents: 3650 },
      { producer: "Ruches d'essai", checkPayee: "", amountCents: 1200 },
    ],
    totalCents: 5350,
    handOverOn: "jeudi 26 novembre",
    orderUrl: "https://pomme.example/amap/famille/cheques",
  });

describe("orderRecapEmail (#166)", () => {
  it("objet et version texte : pastille, salutation, chèques, total, dépôt, bouton", () => {
    const { subject, text: raw } = email();
    const text = plain(raw);
    expect(subject).toBe("AMAP d'essai : récapitulatif de votre commande de décembre");
    expect(text).toContain("✓ Commande enregistrée");
    expect(text).toContain("Bonjour Camille,");
    expect(text).toContain("Votre commande de décembre est enregistrée.");
    expect(text).toContain("Chèques à préparer (1 par producteur)");
    expect(text).toContain(
      "- Ordre : EURL des Trois Moulins (Boulangerie des Trois Moulins) : 5,00 €",
    );
    // Le producteur n'est pas répété quand il est l'ordre du chèque.
    expect(text).toContain("- Ordre : Ferme de la Mimarnel : 36,50 €");
    // Ordre inconnu : on le dit, avec le producteur.
    expect(text).toContain("- Ordre : à demander au référent (Ruches d'essai) : 12,00 €");
    expect(text).toContain("Total : 53,50 €");
    expect(text).toContain(
      "Chèques à déposer à l'AMAP lors de la distribution du jeudi 26 novembre.",
    );
    expect(text).toContain("https://pomme.example/amap/famille/cheques");
  });

  it("version HTML : tableau, total, encadré, bouton, textes échappés", () => {
    const { html } = email();
    expect(html).toContain("Commande enregistrée");
    expect(html).toContain("EURL des Trois Moulins");
    expect(plain(html)).toContain("53,50 €");
    expect(html).toContain("Voir ma commande");
    expect(html).toContain("Ruches d&#39;essai");
    expect(html).not.toContain("<script");
  });

  it("sans distribution connue, l'encadré dit que la date n'est pas encore connue", () => {
    const { text } = orderRecapEmail({
      amap: { name: "AMAP d'essai", theme: null },
      firstName: "Camille",
      month: "décembre",
      cheques: [{ producer: "Ferme", checkPayee: "Ferme", amountCents: 100 }],
      totalCents: 100,
      handOverOn: null,
      orderUrl: "https://pomme.example",
    });
    expect(text).not.toContain("Chèques à déposer");
    expect(text).toContain("Date de remise des chèques pas encore connue");
  });
});
