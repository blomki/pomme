import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_HOME_SECTIONS, type HomeSections } from "@/domain/home-sections";

import { renderWithIntl } from "../../../tests/setup/render";

import { HomeSectionsFields } from "./HomeSectionsFields";

function Harness({
  onChange,
  problems = [],
}: {
  onChange: (next: HomeSections) => void;
  problems?: Array<{ field: string; problem: string }>;
}) {
  const [value, setValue] = useState(DEFAULT_HOME_SECTIONS);
  return (
    <HomeSectionsFields
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      problems={problems}
      onUploadImage={async () => ({ url: "https://stockage.example.org/carotte.webp" })}
      imagesEnabled
      disabled={false}
    />
  );
}

describe("HomeSectionsFields", () => {
  // Frappe lettre à lettre d'un titre : plus de 5 s quand toute la suite tourne en parallèle.
  it("remplit le bandeau et masque une section au clavier", { timeout: 15_000 }, async () => {
    const onChange = vi.fn();
    renderWithIntl(<Harness onChange={onChange} />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Titre du bandeau"), "Ceci n'est pas une carotte");
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        hero: expect.objectContaining({ title: "Ceci n'est pas une carotte" }),
      }),
    );

    const producers = screen.getByRole("switch", { name: "Afficher : Les producteurs" });
    expect(producers).toBeChecked();
    producers.focus();
    await user.keyboard(" ");
    expect(producers).not.toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ producers: { visible: false } }),
    );
  });

  it("envoie une illustration, puis demande sa description", async () => {
    renderWithIntl(<Harness onChange={vi.fn()} />);
    const user = userEvent.setup();
    expect(screen.queryByLabelText(/Description de l'illustration/)).not.toBeInTheDocument();
    await user.upload(
      screen.getByLabelText("Illustration (à droite du bandeau)"),
      new File(["x"], "carotte.png", { type: "image/png" }),
    );
    expect(await screen.findByLabelText(/Description de l'illustration/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retirer l'image" }));
    expect(screen.queryByLabelText(/Description de l'illustration/)).not.toBeInTheDocument();
  });

  it("signale un titre trop long", () => {
    renderWithIntl(
      <Harness onChange={vi.fn()} problems={[{ field: "heroTitle", problem: "too_long" }]} />,
    );
    expect(screen.getByText("Trop long.")).toBeInTheDocument();
  });
});
