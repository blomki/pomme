import { describe, expect, it } from "vitest";

import { archiveBlockers, orphanedReferents, readArchiveRecord } from "./producer-archive";

describe("archiveBlockers", () => {
  it("rien à distribuer ni à remettre : archivage possible", () => {
    expect(archiveBlockers({ pendingOrderLines: 0, unsettledCheques: 0 })).toEqual([]);
  });

  it("commandes à distribuer et chèques pas encore remis bloquent, avec leur nombre", () => {
    expect(archiveBlockers({ pendingOrderLines: 3, unsettledCheques: 2 })).toEqual([
      { kind: "pending_orders", count: 3 },
      { kind: "unsettled_cheques", count: 2 },
    ]);
    expect(archiveBlockers({ pendingOrderLines: 0, unsettledCheques: 1 })).toEqual([
      { kind: "unsettled_cheques", count: 1 },
    ]);
  });
});

describe("orphanedReferents", () => {
  it("garde le rôle à qui suit encore un autre producteur", () => {
    expect(orphanedReferents(["b", "a", "a", "c"], new Set(["c"]))).toEqual(["a", "b"]);
    expect(orphanedReferents([], new Set())).toEqual([]);
  });
});

describe("readArchiveRecord", () => {
  it("relit référents et rôles retirés", () => {
    expect(readArchiveRecord({ referents: ["a", "b"] }, { revokedRoles: ["b"] })).toEqual({
      referents: ["a", "b"],
      revokedRoles: ["b"],
    });
  });

  it("ignore une entrée absente ou mal formée", () => {
    expect(readArchiveRecord(null, "x")).toEqual({ referents: [], revokedRoles: [] });
    expect(readArchiveRecord({ referents: [1, "a"] }, { revokedRoles: "b" })).toEqual({
      referents: ["a"],
      revokedRoles: [],
    });
  });
});
