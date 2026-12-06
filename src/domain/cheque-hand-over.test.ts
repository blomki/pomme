import { describe, expect, it } from "vitest";

import { chequeHandOverDay, closingDay } from "./cheque-hand-over";
import { periodInstants } from "./order-periods";

// Jeudis de décembre 2026 et de janvier 2027.
const open = (date: string) => ({ date, isOpen: true });
const closed = (date: string) => ({ date, isOpen: false });
const december = ["2026-12-03", "2026-12-10", "2026-12-17", "2026-12-24", "2026-12-31"];
const january = ["2027-01-07", "2027-01-14"];

describe("chequeHandOverDay", () => {
  it("commande de janvier clôturée le 25 décembre : le dernier jeudi ouvert de décembre", () => {
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2026-12-25",
        distributions: [...december, ...january].map(open),
      }),
    ).toBe("2026-12-31");
  });

  it("ne dépend pas de l'ordre des distributions reçues", () => {
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2026-12-25",
        distributions: [...january, ...december].reverse().map(open),
      }),
    ).toBe("2026-12-31");
  });

  it("une distribution le jour même de la clôture est retenue", () => {
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2026-12-31",
        distributions: [...december, ...january].map(open),
      }),
    ).toBe("2026-12-31");
  });

  it("ne retient jamais une distribution fermée", () => {
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2026-12-20",
        distributions: [
          ...december.slice(0, 4).map(open),
          closed("2026-12-31"),
          ...january.map(open),
        ],
      }),
    ).toBe("2026-12-24");
  });

  it("ne retient jamais une distribution antérieure à la clôture : repli sur la suivante", () => {
    // Dernière distribution de décembre fermée (fêtes) ; le 24 précède la clôture du 25.
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2026-12-25",
        distributions: [
          ...december.slice(0, 4).map(open),
          closed("2026-12-31"),
          ...january.map(open),
        ],
      }),
    ).toBe("2027-01-07");
  });

  it("clôture tardive, dans le mois commandé : la première distribution ouverte après", () => {
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2027-01-02",
        distributions: [...december, ...january].map(open),
      }),
    ).toBe("2027-01-07");
  });

  it("aucune distribution ouverte après la clôture : date pas encore connue", () => {
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2026-12-25",
        distributions: [
          ...december.slice(0, 4).map(open),
          closed("2026-12-31"),
          closed("2027-01-07"),
        ],
      }),
    ).toBeNull();
    expect(
      chequeHandOverDay({ month: "2027-01", closingDay: "2026-12-25", distributions: [] }),
    ).toBeNull();
  });

  it("changement d'année : commande de janvier passée en décembre de l'année d'avant", () => {
    // Le 31 décembre 2026 appartient bien au mois qui précède janvier 2027.
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2026-12-25",
        distributions: [open("2025-12-31"), open("2026-12-31"), open("2027-12-30")],
      }),
    ).toBe("2026-12-31");
  });

  it("une distribution d'un mois plus ancien que le mois de commande n'est pas la remise prévue", () => {
    // Clôture très tôt (fin novembre) : la remise reste la dernière distribution de décembre.
    expect(
      chequeHandOverDay({
        month: "2027-01",
        closingDay: "2026-11-25",
        distributions: [open("2026-11-26"), ...december.map(open)],
      }),
    ).toBe("2026-12-31");
  });
});

describe("closingDay", () => {
  it("le dernier jour de commande, heure de Paris (pas celle du serveur)", () => {
    // Clôture le 25 décembre : closesAt = 26 décembre à 0 h à Paris, soit le 25 à 23 h UTC.
    expect(closingDay({ ...periodInstants("2026-12-10", "2026-12-25"), closedAt: null })).toBe(
      "2026-12-25",
    );
    // En été (UTC+2), même résultat.
    expect(closingDay({ ...periodInstants("2027-06-10", "2027-06-25"), closedAt: null })).toBe(
      "2027-06-25",
    );
  });

  it("une clôture automatique juste après minuit ne repousse pas le jour de clôture", () => {
    const instants = periodInstants("2026-12-10", "2026-12-25");
    expect(closingDay({ ...instants, closedAt: new Date("2026-12-25T23:05:00Z") })).toBe(
      "2026-12-25",
    );
  });

  it("une clôture à la main plus tôt avance le jour de clôture", () => {
    const instants = periodInstants("2026-12-10", "2026-12-25");
    // Le 20 décembre à 23 h 30 à Paris : encore le 20, même si c'est le 20 à 22 h 30 UTC.
    expect(closingDay({ ...instants, closedAt: new Date("2026-12-20T22:30:00Z") })).toBe(
      "2026-12-20",
    );
  });
});
