import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { HouseholdMemberView, HouseholdView } from "@/server/households";

import { renderWithIntl } from "../../../tests/setup/render";
import { SnackbarProvider } from "../feedback/SnackbarProvider";

import { HouseholdMembers } from "./HouseholdMembers";

const saveRoles = vi.fn();
vi.mock("@/server/households-actions", () => ({
  addMemberAction: vi.fn(),
  resendInvitationAction: vi.fn(),
  setPrimaryContactAction: vi.fn(),
  saveMemberRolesAction: (...args: unknown[]) => saveRoles(...args),
}));
vi.mock("@/server/members-actions", () => ({
  correctMemberEmailAction: vi.fn(),
  resetSecondFactorAction: vi.fn(),
}));

const sacha: HouseholdMemberView = {
  userId: "u1",
  firstName: "Sacha",
  lastName: "Martin",
  email: "sacha@example.org",
  phone: null,
  isPrimary: true,
  status: "active",
  roles: [],
  dutyExempt: false,
  canResetSecondFactor: false,
};

const household = (member: HouseholdMemberView): HouseholdView => ({
  id: "h1",
  name: "Foyer Martin",
  archivedAt: null,
  anonymizedAt: null,
  members: [member],
});

const producers = [
  { amapProducerId: "p1", name: "Chèvrerie des Prés", referentIds: ["u1"] },
  { amapProducerId: "p2", name: "Les Ruches du Vallon", referentIds: [] },
  { amapProducerId: "p3", name: "Ferme Éloïse", referentIds: ["u2"] },
];

const openRoles = (member: HouseholdMemberView, roleProducers = producers) => {
  renderWithIntl(
    <SnackbarProvider>
      <HouseholdMembers
        amapSlug="demo"
        household={household(member)}
        roleProducers={roleProducers}
      />
    </SnackbarProvider>,
  );
  return userEvent
    .click(screen.getByRole("button", { name: "Modifier les rôles de Sacha Martin" }))
    .then(() => screen.getByRole("dialog", { name: "Rôles de Sacha Martin" }));
};

describe("HouseholdMembers, fenêtre « Rôles » (#197)", { timeout: 20_000 }, () => {
  beforeEach(() => vi.clearAllMocks());

  it("montre les producteurs suivis en puces, sans une case par producteur", async () => {
    const dialog = await openRoles({ ...sacha, roles: ["referent"], dutyExempt: true });
    // Deux cases seulement : « Administrateur » et la dispense de permanences.
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(2);
    expect(within(dialog).getByRole("checkbox", { name: "Administrateur" })).not.toBeChecked();
    expect(
      within(dialog).getByRole("list", { name: "Producteurs suivis comme référent" }),
    ).toHaveTextContent("Chèvrerie des Prés");
    // La description du rôle de référent, une seule fois, sous le champ.
    expect(
      within(dialog).getByRole("combobox", { name: "Ajouter un producteur suivi comme référent" }),
    ).toHaveAccessibleDescription(
      "Pointe les chèques, gère les avoirs et les bons de commande du producteur.",
    );
    // Rien n'a changé : « Enregistrer » est inactif mais reste trouvable au clavier (ADR 0063).
    const saveButton = within(dialog).getByRole("button", { name: "Enregistrer" });
    expect(saveButton).toHaveAttribute("aria-disabled", "true");
    expect(saveButton).toHaveAccessibleDescription("Aucune modification à enregistrer.");
    saveButton.focus();
    await userEvent.keyboard("{Enter}");
    expect(saveRoles).not.toHaveBeenCalled();
  });

  it("ajoute un producteur au clavier (sans accents), coche la dispense et enregistre", async () => {
    saveRoles.mockResolvedValue({ status: "saved" });
    // Sacha ne suit encore aucun producteur.
    const dialog = await openRoles(
      sacha,
      producers.map((p) => ({ ...p, referentIds: p.referentIds.filter((id) => id !== "u1") })),
    );
    const field = within(dialog).getByRole("combobox", {
      name: "Ajouter un producteur suivi comme référent",
    });
    await userEvent.type(field, "eloise");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Ferme Éloïse"]);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(
      within(dialog).getByRole("list", { name: "Producteurs suivis comme référent" }),
    ).toHaveTextContent("Ferme Éloïse");
    expect(
      within(dialog).getByText("Ferme Éloïse ajouté aux producteurs suivis."),
    ).toBeInTheDocument();
    // Premier rôle : dispense de permanences cochée d'office (#194).
    expect(
      within(dialog).getByRole("checkbox", { name: "Dispensé(e) de permanences" }),
    ).toBeChecked();
    await userEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    expect(saveRoles).toHaveBeenCalledWith({
      amap: "demo",
      householdId: "h1",
      userId: "u1",
      admin: false,
      referentOf: ["p3"],
      dutyExempt: true,
    });
    expect(await screen.findByText("Rôles de Sacha Martin mis à jour.")).toBeInTheDocument();
  });

  it("retire un producteur par Suppr sur sa croix, avertit, et « Annuler » n'enregistre rien", async () => {
    const dialog = await openRoles({ ...sacha, roles: ["referent"], dutyExempt: true });
    within(dialog)
      .getByRole("button", { name: "Retirer Chèvrerie des Prés des producteurs suivis" })
      .focus();
    await userEvent.keyboard("{Delete}");
    expect(within(dialog).queryByRole("list")).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "Chèvrerie des Prés n'aura plus de référent : personne ne pointera ses chèques.",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Enregistrer" })).not.toHaveAttribute(
      "aria-disabled",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(saveRoles).not.toHaveBeenCalled();
  });

  it("revenir à l'état d'ouverture rend « Enregistrer » de nouveau inactif", async () => {
    const dialog = await openRoles(sacha);
    const adminBox = within(dialog).getByRole("checkbox", { name: "Administrateur" });
    const exempt = within(dialog).getByRole("checkbox", { name: "Dispensé(e) de permanences" });
    const saveButton = within(dialog).getByRole("button", { name: "Enregistrer" });
    await userEvent.click(adminBox);
    expect(saveButton).not.toHaveAttribute("aria-disabled");
    await userEvent.click(adminBox);
    // La dispense, cochée d'office, reste cochée : décochée à la main, plus rien n'a changé.
    await userEvent.click(exempt);
    expect(saveButton).toHaveAttribute("aria-disabled", "true");
  });

  it("retirer puis rajouter un producteur ne compte pas comme une modification", async () => {
    // Sacha suit deux producteurs ; la chèvrerie rajoutée passe en fin de liste.
    const dialog = await openRoles({ ...sacha, roles: ["referent"], dutyExempt: true }, [
      producers[0]!,
      producers[1]!,
      { ...producers[2]!, referentIds: ["u1", "u2"] },
    ]);
    const saveButton = within(dialog).getByRole("button", { name: "Enregistrer" });
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: "Retirer Chèvrerie des Prés des producteurs suivis",
      }),
    );
    expect(saveButton).not.toHaveAttribute("aria-disabled");
    await userEvent.type(
      within(dialog).getByRole("combobox", { name: "Ajouter un producteur suivi comme référent" }),
      "chevrerie",
    );
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(
      within(dialog)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Ferme Éloïse", "Chèvrerie des Prés"]);
    expect(saveButton).toHaveAttribute("aria-disabled", "true");
  });

  it("annonce une erreur du serveur, et l'absence de producteur actif", async () => {
    saveRoles.mockResolvedValue({ status: "last_admin" });
    const dialog = await openRoles({ ...sacha, roles: ["admin"] }, []);
    expect(
      within(dialog).getByText(
        "Aucun producteur actif dans l'AMAP : aucun rôle de référent à donner pour l'instant.",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox")).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("checkbox", { name: "Administrateur" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    expect(await within(dialog).findByText(/dernier administrateur/)).toBeInTheDocument();
  });
});
