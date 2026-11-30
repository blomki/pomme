import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";

import { MyDuties } from "./MyDuties";

const duty = {
  distributionId: "d1",
  date: "2026-12-03",
  startTime: "18:00",
  endTime: "19:30",
  mates: [
    {
      name: "Dominique Petit",
      links: { tel: "tel:+33612345678", signal: "https://signal.me/#p/+33612345678" },
    },
    { name: "Lou Bernard", links: null },
  ],
};

describe("MyDuties", () => {
  it("montre mes permanences par trimestre, avec les autres bénévoles et de quoi les joindre", () => {
    renderWithIntl(
      <MyDuties
        amapSlug="hommesdeterre"
        place="Salle des fêtes"
        noPlan={false}
        quarters={[
          { quarterStart: "2026-10-01", label: "octobre à décembre 2026", duties: [duty] },
        ]}
        availability={null}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Mes permanences" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "octobre à décembre 2026" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "jeudi 3 décembre" })).toBeInTheDocument();
    expect(screen.getByText("De 18 h 00 à 19 h 30 · Salle des fêtes")).toBeInTheDocument();
    expect(
      // jsdom colle le texte masqué au libellé ; un navigateur garde l'espace.
      screen.getByRole("link", { name: /^Appeler ?Dominique Petit$/ }),
    ).toHaveAttribute("href", "tel:+33612345678");
    expect(
      screen.getByRole("link", {
        name: /^Écrire sur Signal ?Dominique Petit \(nouvelle fenêtre\)$/,
      }),
    ).toHaveAttribute("target", "_blank");
    expect(screen.getByText("Pas de numéro renseigné.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /disponibilités/ })).not.toBeInTheDocument();
  });

  it("mène à « Mes disponibilités » pendant la période de réponse", () => {
    renderWithIntl(
      <MyDuties
        amapSlug="hommesdeterre"
        place=""
        noPlan={false}
        quarters={[]}
        availability={{ quarter: "janvier à mars 2027", deadlineOn: "2026-12-13", answered: false }}
      />,
    );
    expect(
      screen.getByRole("region", { name: "Vos disponibilités pour janvier à mars 2027" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Renseigner mes disponibilités" })).toHaveAttribute(
      "href",
      "/hommesdeterre/famille/disponibilites",
    );
    expect(
      screen.getByText("Aucune permanence prévue pour vous pour le moment."),
    ).toBeInTheDocument();
  });

  it("dit quand aucun planning n'est envoyé", () => {
    renderWithIntl(
      <MyDuties amapSlug="hommesdeterre" place="" noPlan quarters={[]} availability={null} />,
    );
    expect(screen.getByText(/pas encore envoyé/)).toBeInTheDocument();
  });
});
