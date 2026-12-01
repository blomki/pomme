/**
 * « Mes permanences » de l'amapien (fiche #146, ADR 0052) : les distributions où il est
 * bénévole, tirées des plannings déjà envoyés (jamais d'un brouillon de l'admin).
 */
import { nextQuarterStart, quarterStartOf } from "./duty-plans";

/** Trimestres montrés à l'amapien : celui en cours et le prochain (si son planning est envoyé). */
export function shownQuarters(today: string): [string, string] {
  return [quarterStartOf(today), nextQuarterStart(today)];
}

/**
 * Permanences à venir : distributions ouvertes, à partir d'aujourd'hui (une permanence du jour
 * reste affichée), dans l'ordre des dates. Une distribution fermée après l'envoi du planning
 * n'a plus de permanence.
 *
 * @example upcomingDuties([{ date: "2026-12-03", isOpen: true }], "2026-12-01") // la garde
 */
export function upcomingDuties<T extends { date: string; isOpen: boolean }>(
  duties: readonly T[],
  today: string,
): T[] {
  return duties
    .filter((d) => d.isOpen && d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Regroupe des permanences (déjà triées) par trimestre, dans l'ordre. */
export function byQuarter<T extends { date: string }>(
  duties: readonly T[],
): Array<{ quarterStart: string; duties: T[] }> {
  const groups: Array<{ quarterStart: string; duties: T[] }> = [];
  for (const duty of duties) {
    const quarterStart = quarterStartOf(duty.date);
    const last = groups.at(-1);
    if (last?.quarterStart === quarterStart) last.duties.push(duty);
    else groups.push({ quarterStart, duties: [duty] });
  }
  return groups;
}
