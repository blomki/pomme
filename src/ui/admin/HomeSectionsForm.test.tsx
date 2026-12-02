import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_HOME_SECTIONS, type HomeSections } from "@/domain/home-sections";
import type { SavePageProblem } from "@/server/pages";

import { renderWithIntl } from "../../../tests/setup/render";

import { HomeSectionsForm } from "./HomeSectionsForm";

/** Le formulaire avec son état, comme dans l'éditeur ; chaque changement est noté. */
function Harness({
  onChange,
  problems = [],
  upload = async () => ({ url: "https://stockage.example.org/pages/carotte.webp" }),
}: {
  onChange: (next: HomeSections) => void;
  problems?: SavePageProblem[];
  upload?: (file: File) => Promise<{ url: string } | { error: string }>;
}) {
  const [value, setValue] = useState(DEFAULT_HOME_SECTIONS);
  return (
    <HomeSectionsForm
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      problems={problems}
      placeholders={{ title: "AMAP de Cambremer", subtitle: "Des paniers chaque jeudi." }}
      imagesEnabled
      uploadImage={upload}
    />
  );
}

const last = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.at(-1)?.[0] as HomeSections;

describe("HomeSectionsForm", () => {
  it("liste les quatre sections dans l'ordre de la page, chacune avec sa case « Afficher »", () => {
    renderWithIntl(<Harness onChange={vi.fn()} />);
    const form = screen.getByRole("region", { name: "Sections de l'accueil" });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Bandeau d'accueil",
      "Billet mis en avant",
      "Prochaine distribution",
      "Les producteurs",
    ]);
    expect(form).toContainElement(
      screen.getByRole("checkbox", { name: "Afficher : Billet mis en avant" }),
    );
    for (const box of screen.getAllByRole("checkbox")) expect(box).toBeChecked();
  });

  it("masque une section en décochant « Afficher »", async () => {
    const onChange = vi.fn();
    renderWithIntl(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Afficher : Les producteurs" }));
    expect(last(onChange).producers.visible).toBe(false);
    expect(last(onChange).latestPost.visible).toBe(true);
  });

  it("remplit le bandeau, avec ce qui s'affichera s'il reste vide", async () => {
    const onChange = vi.fn();
    renderWithIntl(<Harness onChange={onChange} />);
    const title = screen.getByRole("textbox", { name: "Titre du bandeau" });
    expect(title).toHaveAttribute("placeholder", "AMAP de Cambremer");
    expect(screen.getByRole("textbox", { name: "Sous-titre" })).toHaveAttribute(
      "placeholder",
      "Des paniers chaque jeudi.",
    );
    await userEvent.type(title, "Bienvenue");
    expect(last(onChange).hero.title).toBe("Bienvenue");
  });

  it("envoie l'illustration, puis propose sa description et son retrait", async () => {
    const onChange = vi.fn();
    renderWithIntl(<Harness onChange={onChange} />);
    expect(screen.queryByRole("textbox", { name: /Description de l'illustration/ })).toBeNull();
    await userEvent.upload(
      screen.getByLabelText("Choisir une illustration"),
      new File(["x"], "carotte.png", { type: "image/png" }),
    );
    expect(last(onChange).hero.imageUrl).toBe("https://stockage.example.org/pages/carotte.webp");
    await userEvent.type(
      screen.getByRole("textbox", { name: "Description de l'illustration (facultative)" }),
      "Une carotte",
    );
    await userEvent.click(screen.getByRole("button", { name: "Retirer l'illustration" }));
    expect(last(onChange).hero).toMatchObject({ imageUrl: null, imageAlt: "" });
  });

  it("dit pourquoi un envoi d'illustration échoue", async () => {
    renderWithIntl(
      <Harness onChange={vi.fn()} upload={async () => ({ error: "Fichier trop lourd." })} />,
    );
    await userEvent.upload(
      screen.getByLabelText("Choisir une illustration"),
      new File(["x"], "carotte.png", { type: "image/png" }),
    );
    expect(await screen.findByText("Fichier trop lourd.")).toBeInTheDocument();
  });

  it("signale un titre trop long renvoyé par le serveur", () => {
    renderWithIntl(
      <Harness onChange={vi.fn()} problems={[{ field: "heroTitle", problem: "too_long" }]} />,
    );
    expect(screen.getByRole("textbox", { name: "Titre du bandeau" })).toHaveAccessibleDescription(
      "Trop long.",
    );
  });
});
