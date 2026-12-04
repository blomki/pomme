import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";

import { IconPickerDialog } from "./IconPickerDialog";

const icon = (name: string) => ({
  id: `material-symbols:${name}`,
  body: '<path fill="currentColor" d="M0 0h24v24H0z"/>',
  viewBox: "0 0 24 24",
});

describe("IconPickerDialog (#198)", { timeout: 20_000 }, () => {
  it("cherche, choisit aux flèches et enregistre avec Entrée", async () => {
    const search = vi.fn().mockResolvedValue([icon("home"), icon("home-work"), icon("house")]);
    const onSave = vi.fn().mockResolvedValue(true);
    renderWithIntl(
      <IconPickerDialog
        title="Icône pour « Foyers »"
        current={null}
        search={search}
        onSave={onSave}
        onClose={() => undefined}
      />,
    );
    await userEvent.type(screen.getByRole("textbox", { name: "Rechercher une icône" }), "home");
    await waitFor(() => expect(search).toHaveBeenCalledWith("home"));
    expect(await screen.findByText(/^3 icônes trouvées/)).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-label"))).toEqual(["home", "home work", "house"]);
    // Une seule icône joignable par Tab.
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    radios[0]!.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(radios[1]).toHaveAttribute("aria-checked", "true");
    expect(radios[1]).toHaveFocus();
    expect(screen.getByText("Aperçu : home work")).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect(onSave).toHaveBeenCalledWith(icon("home-work"));
  });

  it("dit quand rien ne correspond, et part de l'icône actuelle", async () => {
    renderWithIntl(
      <IconPickerDialog
        title="Icône"
        current={icon("egg")}
        search={vi.fn().mockResolvedValue([])}
        onSave={vi.fn()}
        onClose={() => undefined}
      />,
    );
    expect(screen.getByRole("radio", { name: "egg" })).toHaveAttribute("aria-checked", "true");
    await userEvent.type(screen.getByRole("textbox", { name: "Rechercher une icône" }), "zzz");
    expect(await screen.findByText("Aucune icône ne correspond.")).toBeInTheDocument();
  });
});
