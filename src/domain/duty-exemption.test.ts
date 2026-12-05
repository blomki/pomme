import { describe, expect, it } from "vitest";

import { exemptionFollowUp, exemptOnRoleGrant } from "./duty-exemption";

describe("exemptOnRoleGrant", () => {
  it("dispense une personne qui devient référente ou admin", () => {
    expect(exemptOnRoleGrant([], ["referent"])).toBe(true);
    expect(exemptOnRoleGrant([], ["admin"])).toBe(true);
    expect(exemptOnRoleGrant([], ["admin", "referent"])).toBe(true);
  });

  it("ne touche pas à la dispense de qui avait déjà un de ces rôles, ni sans rôle", () => {
    expect(exemptOnRoleGrant(["referent"], ["referent", "admin"])).toBe(false);
    expect(exemptOnRoleGrant(["admin"], [])).toBe(false);
    expect(exemptOnRoleGrant([], [])).toBe(false);
  });
});

describe("exemptionFollowUp", () => {
  it("prévient l'admin si la personne dispensée a des permanences à venir", () => {
    expect(exemptionFollowUp({ wasExempt: false, isExempt: true, upcomingDuties: 2 })).toBe("add");
    expect(exemptionFollowUp({ wasExempt: false, isExempt: true, upcomingDuties: 0 })).toBe("none");
  });

  it("retire la tâche quand la dispense est levée, rien sinon", () => {
    expect(exemptionFollowUp({ wasExempt: true, isExempt: false, upcomingDuties: 2 })).toBe("drop");
    expect(exemptionFollowUp({ wasExempt: true, isExempt: true, upcomingDuties: 2 })).toBe("none");
    expect(exemptionFollowUp({ wasExempt: false, isExempt: false, upcomingDuties: 1 })).toBe(
      "none",
    );
  });
});
