import { beforeEach, describe, expect, it, vi } from "vitest";

import { ForbiddenError } from "./auth/errors";

// Server Actions des commandes du mois (story D2, page Commandes). Les règles et la vérification
// du rôle admin vivent dans order-periods.ts, testées avec une vraie base
// (tests/integration/order-periods.test.ts). Ici, on vérifie ce que l'action ajoute : le refus
// d'un non-admin traduit en { status: "forbidden" } sans rien rafraîchir, et, après une action
// réussie, le rafraîchissement des deux écrans qui montrent la période (page Commandes et card
// du tableau de bord).

const fakeCtx = { amapId: "amap-1", userId: "user-1" };
const runAmapAction = vi.fn(
  async (_slug: string, _returnPath: string, fn: (tx: unknown, ctx: unknown) => unknown) => {
    // Même traduction des refus que le vrai runAmapAction (amap-action.ts).
    try {
      return { ctx: fakeCtx, result: await fn({}, fakeCtx) };
    } catch (error) {
      if (error instanceof ForbiddenError) return { status: "forbidden" as const };
      throw error;
    }
  },
);
vi.mock("./amap-action", () => ({
  runAmapAction: (...args: Parameters<typeof runAmapAction>) => runAmapAction(...args),
}));

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (path: string) => revalidatePath(path) }));

const periods = {
  saveOrderPeriodDates: vi.fn(),
  closeOrderPeriod: vi.fn(),
  reopenOrderPeriod: vi.fn(),
  planReminders: vi.fn(),
};
vi.mock("./order-periods", () => ({
  saveOrderPeriodDates: (...a: unknown[]) => periods.saveOrderPeriodDates(...a),
  closeOrderPeriod: (...a: unknown[]) => periods.closeOrderPeriod(...a),
  reopenOrderPeriod: (...a: unknown[]) => periods.reopenOrderPeriod(...a),
  planReminders: (...a: unknown[]) => periods.planReminders(...a),
}));

const sendCampaign = vi.fn();
vi.mock("./email/campaigns", () => ({ sendCampaign: (...a: unknown[]) => sendCampaign(...a) }));
vi.mock("./order-reminders", () => ({
  reminderNotification: () => ({ content: { subject: "Pensez à commander" } }),
}));
vi.mock("./amap", () => ({ getAmapBySlug: async () => ({ name: "Les Hommes de terre" }) }));
vi.mock("@/db/client", () => ({ getDatabase: () => ({}) }));

const {
  closeOrderPeriodAction,
  remindHouseholdsAction,
  reopenOrderPeriodAction,
  saveOrderPeriodDatesAction,
} = await import("./order-periods-actions");

const PERIOD_ID = "0193a1b2-0000-7000-8000-000000000001";

/** Chaque action, avec la fonction de order-periods.ts qu'elle appelle et son résultat. */
const actions = [
  {
    name: "Fixer ou modifier les dates",
    run: () =>
      saveOrderPeriodDatesAction("hommesdeterre", {
        month: "2026-12",
        opensOn: "2026-11-10",
        closesOn: "2026-11-25",
      }),
    inner: periods.saveOrderPeriodDates,
    result: { status: "saved", period: "scheduled" },
  },
  {
    name: "Clôturer maintenant",
    run: () => closeOrderPeriodAction("hommesdeterre", PERIOD_ID),
    inner: periods.closeOrderPeriod,
    result: { status: "closed", cheques: 12 },
  },
  {
    name: "Rouvrir les commandes",
    run: () =>
      reopenOrderPeriodAction("hommesdeterre", { periodId: PERIOD_ID, closesOn: "2026-12-10" }),
    inner: periods.reopenOrderPeriod,
    result: { status: "reopened" },
  },
] as const;

describe("actions de la période de commande", () => {
  beforeEach(() => vi.clearAllMocks());

  describe.each(actions)("$name", ({ run, inner, result }) => {
    it("accès autorisé : rend le résultat et rafraîchit la page Commandes et le tableau de bord", async () => {
      inner.mockResolvedValue(result);
      await expect(run()).resolves.toEqual(result);
      expect(runAmapAction).toHaveBeenCalledWith(
        "hommesdeterre",
        "/hommesdeterre/admin/commandes",
        expect.any(Function),
      );
      expect(revalidatePath).toHaveBeenCalledWith("/hommesdeterre/admin/commandes");
      expect(revalidatePath).toHaveBeenCalledWith("/hommesdeterre/admin");
    });

    it("accès refusé : « forbidden », sans rien rafraîchir", async () => {
      inner.mockRejectedValue(new ForbiddenError());
      await expect(run()).resolves.toEqual({ status: "forbidden" });
      expect(revalidatePath).not.toHaveBeenCalled();
    });
  });

  describe("Relancer", () => {
    it("accès autorisé : envoie un email par destinataire et rend les compteurs", async () => {
      periods.planReminders.mockResolvedValue({
        status: "ready",
        periodId: PERIOD_ID,
        month: "2026-12",
        closesOn: "2026-11-25",
        recipients: [
          { userId: "u1", email: "a@example.org", firstName: "Alex" },
          { userId: "u2", email: "b@example.org", firstName: "Sam" },
        ],
      });
      sendCampaign.mockResolvedValue({ sent: 2, skipped: 0, failed: 0 });
      await expect(remindHouseholdsAction("hommesdeterre", PERIOD_ID)).resolves.toEqual({
        status: "sent",
        sent: 2,
        skipped: 0,
        failed: 0,
      });
      expect(runAmapAction.mock.calls[0]?.[1]).toBe("/hommesdeterre/admin/commandes");
      expect(sendCampaign.mock.calls[0]?.[3]).toHaveLength(2);
    });

    it("accès refusé : « forbidden », aucun email", async () => {
      periods.planReminders.mockRejectedValue(new ForbiddenError());
      await expect(remindHouseholdsAction("hommesdeterre", PERIOD_ID)).resolves.toEqual({
        status: "forbidden",
      });
      expect(sendCampaign).not.toHaveBeenCalled();
    });
  });
});
