import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";

import { ChipPicker } from "./ChipPicker";

const options = [
  { id: "a", label: "Élodie Léger (Foyer Léger)" },
  { id: "b", label: "Camille Durand (Foyer Durand)" },
  { id: "c", label: "Robin Martin" },
];

function Harness({ initial = [] as string[] }) {
  const [selected, setSelected] = useState(initial);
  return (
    <>
      <ChipPicker
        label="Ajouter un référent"
        noOptionsText="Personne"
        listLabel="Référents choisis"
        options={options}
        selected={selected}
        onChange={setSelected}
        removeLabel={(name) => `Retirer ${name} des référents`}
        addedMessage={(name) => `${name} ajouté.`}
        removedMessage={(name) => `${name} retiré.`}
      />
      <div data-testid="selected">{selected.join(",")}</div>
    </>
  );
}

describe("ChipPicker (#192)", { timeout: 20_000 }, () => {
  it("cherche sans accents ni majuscules, ajoute au clavier une puce, et l'annonce", async () => {
    renderWithIntl(<Harness />);
    const field = screen.getByRole("combobox", { name: "Ajouter un référent" });
    await userEvent.type(field, "leger");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Élodie Léger (Foyer Léger)",
    ]);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByTestId("selected")).toHaveTextContent("a");
    expect(field).toHaveValue("");
    expect(screen.getByRole("list", { name: "Référents choisis" })).toHaveTextContent(
      "Élodie Léger (Foyer Léger)",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Élodie Léger (Foyer Léger) ajouté.");
  });

  it("ne propose pas une personne déjà choisie", async () => {
    renderWithIntl(<Harness initial={["b"]} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Ajouter un référent" }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Élodie Léger (Foyer Léger)",
      "Robin Martin",
    ]);
  });

  it("retire une puce par sa croix, ou par Suppr sur la croix, et rend le focus au champ", async () => {
    renderWithIntl(<Harness initial={["a", "b"]} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Retirer Élodie Léger (Foyer Léger) des référents" }),
    );
    expect(screen.getByTestId("selected")).toHaveTextContent(/^b$/);
    expect(screen.getByRole("status")).toHaveTextContent("Élodie Léger (Foyer Léger) retiré.");
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Ajouter un référent" })).toHaveFocus(),
    );
    const cross = screen.getByRole("button", {
      name: "Retirer Camille Durand (Foyer Durand) des référents",
    });
    cross.focus();
    await userEvent.keyboard("{Delete}");
    expect(screen.getByTestId("selected")).toBeEmptyDOMElement();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
