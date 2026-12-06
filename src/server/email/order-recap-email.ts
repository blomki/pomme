import { createTranslator } from "next-intl";

import type { AmapTheme } from "@/db/schema";
import { formatEuros } from "@/domain/catalog";
import messages from "@/i18n/messages/fr.json";

import { renderEmail } from "./layout";
import type { EmailContent } from "./mailer";

/**
 * Récapitulatif de commande, envoyé à la clôture des commandes du mois (fiche #166, ADR 0053) :
 * pastille « Commande enregistrée », un chèque par producteur (ordre, producteur si différent,
 * montant avoirs déduits), le total, le jour de dépôt des chèques et un bouton vers la liste des
 * chèques. Aux couleurs de l'AMAP. Les montants sont ceux des chèques calculés à la clôture.
 */
export function orderRecapEmail(params: {
  amap: { name: string; theme: AmapTheme | null };
  firstName: string;
  /** Mois commandé, en toutes lettres (« décembre »). */
  month: string;
  cheques: ReadonlyArray<{ producer: string; checkPayee: string; amountCents: number }>;
  totalCents: number;
  /**
   * Distribution où se remettent les chèques (« jeudi 31 décembre », ADR 0064), ou null si elle
   * n'est pas encore connue.
   */
  handOverOn: string | null;
  orderUrl: string;
}): EmailContent {
  const t = createTranslator({ locale: "fr", messages, namespace: "Email.orderRecap" });
  const total = formatEuros(params.totalCents);
  const values = { amap: params.amap.name, month: params.month };
  return renderEmail(
    { name: params.amap.name, theme: params.amap.theme },
    {
      subject: t("subject", values),
      preview: t("preview", { count: params.cheques.length, total }),
      badge: t("badge"),
      greeting: t("greeting", { firstName: params.firstName }),
      paragraphs: [t("intro", values)],
      amounts: {
        title: t("chequesTitle"),
        rows: params.cheques.map((c) => {
          const payee = c.checkPayee.trim();
          return {
            label: t("payeeLabel"),
            value: payee || t("noPayee"),
            // Le producteur, s'il n'est pas déjà l'ordre du chèque.
            detail: payee && payee !== c.producer ? c.producer : payee ? undefined : c.producer,
            amount: formatEuros(c.amountCents),
          };
        }),
        totalLabel: t("total"),
        total,
      },
      info: params.handOverOn ? t("handOver", { date: params.handOverOn }) : t("handOverUnknown"),
      action: { label: t("button"), url: params.orderUrl },
      notes: [],
      footer: t("footer", values),
    },
  );
}
