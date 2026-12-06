/**
 * Jour de remise des chèques des familles (fiche #211, ADR 0064).
 *
 * Les commandes de janvier se passent en décembre et ferment, par défaut, le 25 décembre. À la
 * clôture, le montant et l'ordre de chaque chèque sont connus : les familles remettent leurs
 * chèques la dernière semaine du mois où se passe la commande, c'est-à-dire à la **dernière
 * distribution ouverte de décembre**, à condition qu'elle tombe au plus tôt le jour de la
 * clôture (avant, les montants ne sont pas encore connus).
 *
 * Repli : si aucune distribution ne remplit ces conditions (par exemple la dernière de décembre
 * est fermée pour les fêtes), la première distribution ouverte après la clôture. Sinon, la date
 * n'est pas encore connue (null).
 *
 * Tout se compare en jours du calendrier de Paris (« 2026-12-31 ») : une distribution a lieu un
 * jour donné, et le jour de clôture se lit à l'heure de Paris, jamais à celle du serveur.
 */
import { addMonths, monthOf } from "./distributions";
import { parisDay } from "./order-periods";

/**
 * Jour de clôture des commandes d'une période, heure de Paris.
 *
 * C'est le dernier jour où l'on peut commander (`closesAt` tombe à minuit, à la fin de ce
 * jour). Si l'admin a clôturé plus tôt à la main (`closedAt`), c'est ce jour-là : les montants
 * sont alors connus plus tôt. Une clôture automatique, enregistrée juste après minuit, ne
 * repousse pas le jour de clôture.
 *
 * @example closingDay({ closesAt: new Date("2026-12-25T23:00:00Z"), closedAt: null }) // « 2026-12-25 »
 */
export function closingDay(period: { closesAt: Date; closedAt: Date | null }): string {
  const planned = parisDay(new Date(period.closesAt.getTime() - 1));
  if (!period.closedAt) return planned;
  const actual = parisDay(period.closedAt);
  return actual < planned ? actual : planned;
}

export type HandOverDistribution = {
  /** Jour de la distribution, « AAAA-MM-JJ ». */
  date: string;
  /** Une distribution fermée (vacances, jour férié…) n'est jamais retenue. */
  isOpen: boolean;
};

/**
 * Jour où les familles remettent les chèques d'un mois commandé, ou null s'il n'est pas encore
 * connu.
 *
 * @param input.month mois commandé, « AAAA-MM » (« 2027-01 »)
 * @param input.closingDay jour de clôture des commandes (voir `closingDay`)
 * @param input.distributions distributions de l'AMAP, dans n'importe quel ordre
 *
 * @example chequeHandOverDay({ month: "2027-01", closingDay: "2026-12-25", distributions: [{ date: "2026-12-31", isOpen: true }, { date: "2027-01-07", isOpen: true }] }) // « 2026-12-31 »
 */
export function chequeHandOverDay(input: {
  month: string;
  closingDay: string;
  distributions: readonly HandOverDistribution[];
}): string | null {
  // Distributions possibles : ouvertes, au plus tôt le jour de la clôture, dans l'ordre.
  const candidates = input.distributions
    .filter((d) => d.isOpen && d.date >= input.closingDay)
    .map((d) => d.date)
    .sort();
  const orderingMonth = addMonths(input.month, -1);
  const lastOfOrderingMonth = candidates.filter((date) => monthOf(date) === orderingMonth).at(-1);
  return lastOfOrderingMonth ?? candidates[0] ?? null;
}
