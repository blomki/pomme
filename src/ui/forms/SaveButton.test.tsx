import { renderHook, act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";

import { SaveButton } from "./SaveButton";
import { useUnsavedChanges } from "./useUnsavedChanges";

/** Petit formulaire : un champ, un bouton Enregistrer qui « enregistre » aussitôt. */
function Form({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState("Ferme");
  const { dirty, markSaved } = useUnsavedChanges({ name });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(name);
        markSaved({ name });
      }}
    >
      <label>
        Nom
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <SaveButton type="submit" dirty={dirty} blocked={name.trim() === ""}>
        Enregistrer
      </SaveButton>
    </form>
  );
}

describe("useUnsavedChanges", () => {
  it("compare les valeurs à celles du dernier enregistrement", () => {
    const { result, rerender } = renderHook(({ values }) => useUnsavedChanges(values), {
      initialProps: { values: { a: 1 } },
    });
    expect(result.current.dirty).toBe(false);
    rerender({ values: { a: 2 } });
    expect(result.current.dirty).toBe(true);
    rerender({ values: { a: 1 } });
    expect(result.current.dirty).toBe(false);
    rerender({ values: { a: 2 } });
    act(() => result.current.markSaved({ a: 2 }));
    expect(result.current.dirty).toBe(false);
  });

  it("considère une simple proposition comme à enregistrer", () => {
    const { result } = renderHook(() => useUnsavedChanges({ a: 1 }, { unsaved: true }));
    expect(result.current.dirty).toBe(true);
    act(() => result.current.markSaved({ a: 1 }));
    expect(result.current.dirty).toBe(false);
  });
});

describe("SaveButton", () => {
  it("reste focalisable mais inactif tant que rien n'a changé", async () => {
    const onSave = vi.fn();
    renderWithIntl(<Form onSave={onSave} />);
    const button = screen.getByRole("button", { name: "Enregistrer" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription("Aucune modification à enregistrer.");
    expect(button).not.toBeDisabled();
    button.focus();
    expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("n'envoie rien par Entrée dans un champ sans modification", async () => {
    const onSave = vi.fn();
    renderWithIntl(<Form onSave={onSave} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Nom" }), "{Enter}");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("s'active après une modification, puis redevient inactif une fois enregistré", async () => {
    const onSave = vi.fn();
    renderWithIntl(<Form onSave={onSave} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Nom" }), " du Pré");
    const button = screen.getByRole("button", { name: "Enregistrer" });
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(button).not.toHaveAccessibleDescription();
    await userEvent.click(button);
    expect(onSave).toHaveBeenCalledWith("Ferme du Pré");
    expect(button).toHaveAttribute("aria-disabled", "true");
  });

  it("reste inactif quand le formulaire est bloqué, sans dire qu'il n'y a rien à enregistrer", async () => {
    const onSave = vi.fn();
    renderWithIntl(<Form onSave={onSave} />);
    await userEvent.clear(screen.getByRole("textbox", { name: "Nom" }));
    const button = screen.getByRole("button", { name: "Enregistrer" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAccessibleDescription();
  });
});
