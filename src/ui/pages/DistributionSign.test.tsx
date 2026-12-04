import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "../../../tests/setup/render";
import { contrastRatio } from "../theme/contrast";
import { AMAP_DEMO_KEY_COLORS, DEFAULT_AMAP_KEY_COLORS } from "../theme/key-colors";
import { createM3Schemes } from "../theme/m3-colors";

import { BOARD_TINT, DistributionSign } from "./DistributionSign";

/** Mélange de deux couleurs, comme `color-mix(in srgb, a p%, b)` du navigateur. */
function mix(a: string, b: string, percent: number): string {
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [ca, cb] = [channels(a), channels(b)];
  return `#${ca
    .map((value, i) => Math.round((value * percent + cb[i]! * (100 - percent)) / 100))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}

describe("DistributionSign", () => {
  it("affiche son contenu ; le dessin est caché aux lecteurs d'écran", () => {
    const { container } = renderWithIntl(
      <DistributionSign>
        <h2>Prochaine distribution</h2>
        <button type="button">Rejoindre l&apos;AMAP</button>
      </DistributionSign>,
    );

    expect(screen.getByRole("heading", { name: "Prochaine distribution" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rejoindre l'AMAP" })).toBeInTheDocument();
    const drawings = container.querySelectorAll("svg");
    expect(drawings).toHaveLength(3);
    for (const svg of drawings) expect(svg.closest("[aria-hidden='true']")).not.toBeNull();
  });

  // Le fond teinté de la pancarte doit garder les textes lisibles (WCAG 2.2 AA, 4,5:1).
  for (const [name, keys] of Object.entries({
    défaut: DEFAULT_AMAP_KEY_COLORS,
    ...AMAP_DEMO_KEY_COLORS,
  })) {
    it(`garde les textes lisibles sur la pancarte (${name}, clair et sombre)`, () => {
      for (const scheme of Object.values(createM3Schemes(keys))) {
        const board = mix(scheme.tertiaryContainer, scheme.surfaceContainerLow, BOARD_TINT);
        expect(contrastRatio(scheme.onSurface, board)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(scheme.onSurfaceVariant, board)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
