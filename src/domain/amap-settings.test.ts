import { describe, expect, it } from "vitest";

import {
  checkAmapParameters,
  checkAmapSettings,
  effectiveParameters,
  isAmapParameter,
  type AmapSettingsInput,
} from "./amap-settings";

const valid: AmapSettingsInput = {
  name: "AMAP des Vergers",
  colors: { primary: "#4f7a28", secondary: "#8c4a2f", tertiary: "#c9a227" },
};

describe("checkAmapSettings", () => {
  it("accepte des réglages complets", () => {
    expect(checkAmapSettings(valid)).toEqual([]);
  });

  it("refuse un nom vide ou trop long, une couleur mal formée", () => {
    expect(
      checkAmapSettings({ ...valid, name: " ", colors: { ...valid.colors, tertiary: "doré" } }),
    ).toEqual([
      { field: "name", problem: "required" },
      { field: "tertiary", problem: "color" },
    ]);
    expect(checkAmapSettings({ ...valid, name: "x".repeat(81) })).toEqual([
      { field: "name", problem: "too_long" },
    ]);
  });
});

describe("checkAmapParameters", () => {
  it("accepte des paramètres dans leurs bornes, bornes comprises", () => {
    expect(
      checkAmapParameters({
        volunteersPerDistribution: 1,
        experiencedThreshold: 50,
        membershipExpiryAlertDays: 30,
        orderReminderDays: 0,
      }),
    ).toEqual([]);
  });

  it("ne contrôle que les paramètres envoyés", () => {
    expect(checkAmapParameters({})).toEqual([]);
    expect(checkAmapParameters({ orderReminderDays: 3 })).toEqual([]);
  });

  it("refuse un paramètre hors de ses bornes ou non entier", () => {
    expect(
      checkAmapParameters({
        volunteersPerDistribution: 0,
        experiencedThreshold: 2.5,
        membershipExpiryAlertDays: 181,
        orderReminderDays: Number.NaN,
      }),
    ).toEqual([
      { field: "volunteersPerDistribution", problem: "range" },
      { field: "experiencedThreshold", problem: "range" },
      { field: "membershipExpiryAlertDays", problem: "range" },
      { field: "orderReminderDays", problem: "range" },
    ]);
  });
});

describe("isAmapParameter", () => {
  it("reconnaît les paramètres, et rien d'autre", () => {
    expect(isAmapParameter("orderReminderDays")).toBe(true);
    expect(isAmapParameter("name")).toBe(false);
    expect(isAmapParameter("toString")).toBe(false);
    expect(isAmapParameter(3)).toBe(false);
  });
});

describe("effectiveParameters", () => {
  it("complète les paramètres absents par les valeurs par défaut", () => {
    expect(effectiveParameters({ experiencedThreshold: 4 })).toEqual({
      volunteersPerDistribution: 3,
      experiencedThreshold: 4,
      membershipExpiryAlertDays: 30,
      orderReminderDays: 2,
    });
    expect(effectiveParameters(null)).toEqual({
      volunteersPerDistribution: 3,
      experiencedThreshold: 6,
      membershipExpiryAlertDays: 30,
      orderReminderDays: 2,
    });
  });
});
