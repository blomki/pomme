/**
 * Réglages d'une AMAP par ses administrateurs (story A4, ADR 0032) : nom affiché, couleurs clés,
 * police des titres, email de contact. L'adresse (slug) ne se change pas ici : seul le
 * gestionnaire le peut. Le lieu et les horaires de distribution se règlent depuis le planning
 * (story D1).
 *
 * Les paramètres (bénévoles, seuil « expérimenté », alerte d'adhésion, rappel avant clôture) se
 * règlent chacun sur la page du thème où ils agissent (ADR 0051) : ils ont leur propre contrôle.
 */

import { isHexColor, MAX_AMAP_NAME_LENGTH } from "./amap-creation";
import { MEMBERSHIP_EXPIRY_ALERT_DAYS } from "./memberships";

/** Valeurs par défaut des paramètres (cahier des charges). */
export const DEFAULT_AMAP_PARAMETERS = {
  volunteersPerDistribution: 3,
  experiencedThreshold: 6,
  membershipExpiryAlertDays: MEMBERSHIP_EXPIRY_ALERT_DAYS,
  // Rappel automatique aux foyers sans commande, ce nombre de jours avant la clôture (D5).
  orderReminderDays: 2,
} as const;

/** Bornes de chaque paramètre : de quoi refuser une faute de frappe (« 300 bénévoles »). */
export const AMAP_PARAMETER_BOUNDS = {
  volunteersPerDistribution: { min: 1, max: 20 },
  experiencedThreshold: { min: 1, max: 50 },
  membershipExpiryAlertDays: { min: 1, max: 180 },
  // 0 : pas de rappel automatique.
  orderReminderDays: { min: 0, max: 14 },
} as const;
export type AmapParameter = keyof typeof AMAP_PARAMETER_BOUNDS;

export type AmapSettingsInput = {
  name: string;
  colors: { primary: string; secondary: string; tertiary: string };
};

export type AmapSettingsProblem =
  | { field: "name"; problem: "required" | "too_long" }
  | { field: "primary" | "secondary" | "tertiary"; problem: "color" };

export type AmapParameterProblem = { field: AmapParameter; problem: "range" };

export function isAmapParameter(value: unknown): value is AmapParameter {
  return typeof value === "string" && Object.hasOwn(AMAP_PARAMETER_BOUNDS, value);
}

/**
 * Contrôle des réglages : nom et couleurs « #rrggbb ».
 *
 * @example checkAmapSettings({ name: " ", colors: { … } }) // [{ field: "name", problem: "required" }]
 */
export function checkAmapSettings(input: AmapSettingsInput): AmapSettingsProblem[] {
  const problems: AmapSettingsProblem[] = [];
  const name = input.name.trim();
  if (name === "") problems.push({ field: "name", problem: "required" });
  else if (name.length > MAX_AMAP_NAME_LENGTH) {
    problems.push({ field: "name", problem: "too_long" });
  }
  for (const field of ["primary", "secondary", "tertiary"] as const) {
    if (!isHexColor(input.colors[field])) problems.push({ field, problem: "color" });
  }
  return problems;
}

/**
 * Contrôle des paramètres envoyés : chacun doit être un entier dans ses bornes. Seuls les
 * paramètres présents sont contrôlés, car une page n'en envoie que quelques-uns (ceux de son
 * thème) ; les autres gardent leur valeur.
 *
 * @example checkAmapParameters({ orderReminderDays: 15 }) // [{ field: "orderReminderDays", problem: "range" }]
 */
export function checkAmapParameters(
  parameters: Partial<Record<AmapParameter, number>>,
): AmapParameterProblem[] {
  const problems: AmapParameterProblem[] = [];
  for (const field of Object.keys(AMAP_PARAMETER_BOUNDS) as AmapParameter[]) {
    if (!(field in parameters)) continue;
    const value = parameters[field]!;
    const { min, max } = AMAP_PARAMETER_BOUNDS[field];
    if (!Number.isInteger(value) || value < min || value > max) {
      problems.push({ field, problem: "range" });
    }
  }
  return problems;
}

/** Paramètres enregistrés, complétés par les valeurs par défaut. */
export function effectiveParameters(
  settings: Partial<Record<AmapParameter, number>> | null | undefined,
): Record<AmapParameter, number> {
  return {
    volunteersPerDistribution:
      settings?.volunteersPerDistribution ?? DEFAULT_AMAP_PARAMETERS.volunteersPerDistribution,
    experiencedThreshold:
      settings?.experiencedThreshold ?? DEFAULT_AMAP_PARAMETERS.experiencedThreshold,
    membershipExpiryAlertDays:
      settings?.membershipExpiryAlertDays ?? DEFAULT_AMAP_PARAMETERS.membershipExpiryAlertDays,
    orderReminderDays: settings?.orderReminderDays ?? DEFAULT_AMAP_PARAMETERS.orderReminderDays,
  };
}
