import { describe, expect, it } from "vitest";

import { byQuarter, shownQuarters, upcomingDuties } from "./my-duties";

describe("shownQuarters", () => {
  it("donne le trimestre en cours et le suivant", () => {
    expect(shownQuarters("2026-12-01")).toEqual(["2026-10-01", "2027-01-01"]);
    expect(shownQuarters("2027-01-01")).toEqual(["2027-01-01", "2027-04-01"]);
  });
});

describe("upcomingDuties", () => {
  const duties = [
    { id: "c", date: "2026-12-10", isOpen: true },
    { id: "a", date: "2026-11-26", isOpen: true },
    { id: "b", date: "2026-12-03", isOpen: true },
    { id: "f", date: "2026-12-17", isOpen: false },
  ];

  it("garde les distributions ouvertes à venir, celle du jour comprise, par date", () => {
    expect(upcomingDuties(duties, "2026-12-03").map((d) => d.id)).toEqual(["b", "c"]);
  });

  it("ne garde rien quand tout est passé", () => {
    expect(upcomingDuties(duties, "2027-01-01")).toEqual([]);
  });
});

describe("byQuarter", () => {
  it("regroupe par trimestre, dans l'ordre", () => {
    expect(
      byQuarter([{ date: "2026-12-03" }, { date: "2026-12-10" }, { date: "2027-01-07" }]),
    ).toEqual([
      { quarterStart: "2026-10-01", duties: [{ date: "2026-12-03" }, { date: "2026-12-10" }] },
      { quarterStart: "2027-01-01", duties: [{ date: "2027-01-07" }] },
    ]);
    expect(byQuarter([])).toEqual([]);
  });
});
