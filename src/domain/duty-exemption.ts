/**
 * Dispense de permanences (fiche #194, ADR 0061). Une personne dispensée ne fait pas de
 * distribution : ni dans le planning (génération et choix à la main), ni dans les emails de
 * disponibilités. La dispense est propre à la personne, pas à son foyer.
 */
import type { AmapRoleName } from "./roles";

/** Rôles qui dispensent d'office : ils ont d'autres tâches le jour des distributions. */
export const EXEMPTING_ROLES: readonly AmapRoleName[] = ["admin", "referent"];

/**
 * Dispense à poser d'office après un changement de rôles : seulement quand la personne reçoit
 * un rôle qui dispense alors qu'elle n'en avait aucun. Un admin qui l'a décochée pour un
 * référent ne la voit pas recochée quand ce référent suit un producteur de plus.
 */
export function exemptOnRoleGrant(
  before: readonly AmapRoleName[],
  after: readonly AmapRoleName[],
): boolean {
  const had = before.some((role) => EXEMPTING_ROLES.includes(role));
  const has = after.some((role) => EXEMPTING_ROLES.includes(role));
  return !had && has;
}

/**
 * Tâche « À suivre » de l'admin quand la dispense change (une par personne) : la créer si la
 * personne devient dispensée avec des permanences à venir (elles restent au planning : à
 * remplacer) ; la retirer si elle n'est plus dispensée.
 */
export function exemptionFollowUp(params: {
  wasExempt: boolean;
  isExempt: boolean;
  upcomingDuties: number;
}): "add" | "drop" | "none" {
  if (params.isExempt && !params.wasExempt && params.upcomingDuties > 0) return "add";
  if (!params.isExempt && params.wasExempt) return "drop";
  return "none";
}
