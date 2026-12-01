import type { AmapTheme } from "@/db/schema";
import { createM3Schemes } from "@/ui/theme/m3-colors";
import { PLATFORM_THEME, resolveThemeConfig } from "@/ui/theme/key-colors";

import { escapeHtml } from "./escape-html";
import type { EmailContent } from "./mailer";

/** Expéditeur affiché dans l'email : la plateforme Pomme, ou une AMAP avec ses couleurs. */
export type EmailBrand = { name: string; theme: AmapTheme | null };

export const PLATFORM_BRAND: EmailBrand = { name: "Pomme", theme: null };

export type EmailBody = {
  subject: string;
  /** Texte d'aperçu montré par la messagerie à côté de l'objet. */
  preview?: string;
  greeting: string;
  paragraphs: string[];
  /** Bouton principal (lien), recopié en clair dans la version texte. */
  action?: { label: string; url: string };
  /** Petites lignes sous le bouton (validité, « ignorez cet email si… »). */
  notes?: string[];
  /** Pied de page (pourquoi cet email, qui l'envoie). */
  footer: string;
  /** Pastille en tête du message (« ✓ Commande enregistrée », fiche #166). */
  badge?: string;
  /**
   * Tableau de montants (chèques du récapitulatif de commande, fiche #166) : une ligne par
   * chèque, puis le total. Placé après les paragraphes, avant l'encadré et le bouton.
   */
  amounts?: {
    title: string;
    rows: Array<{ label: string; value: string; detail?: string; amount: string }>;
    totalLabel: string;
    total: string;
  };
  /** Encadré d'information (« Chèques à déposer… »), avant le bouton. */
  info?: string;
};

/** Couleurs de l'email, en clair : la plupart des messageries n'appliquent pas le mode sombre. */
function emailColors(brand: EmailBrand) {
  const config = brand.theme ? resolveThemeConfig(brand.theme) : PLATFORM_THEME;
  const { light } = createM3Schemes(config.keyColors);
  return {
    background: light.surfaceContainer,
    card: light.surface,
    text: light.onSurface,
    muted: light.onSurfaceVariant,
    header: light.primary,
    onHeader: light.onPrimary,
    button: light.primary,
    onButton: light.onPrimary,
    outline: light.outlineVariant,
    tint: light.primaryContainer,
    onTint: light.onPrimaryContainer,
    infoBackground: light.secondaryContainer,
    onInfo: light.onSecondaryContainer,
  };
}

/**
 * Pastille « fait » : vert fixe, contraste vérifié (rapport > 7:1), et non une couleur de
 * l'AMAP. Le vert dit « c'est bon » quelle que soit la palette ; les messageries n'ont pas de
 * rôle « succès » à reprendre du thème.
 */
const SUCCESS = { background: "#d7f5dd", text: "#0f5223" };

const FONT = "Calibri, Carlito, Arial, Helvetica, sans-serif";

/**
 * Met un email en forme : version texte complète (lisible partout, sans HTML ni image) et
 * version HTML simple aux couleurs de l'AMAP.
 *
 * Pourquoi des tableaux et des styles « en ligne » : beaucoup de messageries (Outlook, Gmail)
 * ignorent les feuilles de style et la mise en page moderne. Aucune image : l'email reste
 * complet même quand les images sont bloquées. Les couleurs sont des rôles Material Design 3
 * (primary / onPrimary…), dont le contraste est garanti quelle que soit la couleur choisie.
 */
export function renderEmail(brand: EmailBrand, body: EmailBody): EmailContent {
  const c = emailColors(brand);
  const e = escapeHtml;

  const amounts = body.amounts;
  const text = [
    ...(body.badge ? [body.badge, ""] : []),
    // Sans formule d'appel (email groupé, story H1 : le message la contient), pas de ligne vide.
    ...(body.greeting ? [body.greeting, ""] : []),
    ...body.paragraphs.flatMap((paragraph) => [paragraph, ""]),
    ...(amounts
      ? [
          amounts.title,
          ...amounts.rows.map(
            (r) => `- ${r.label} ${r.value}${r.detail ? ` (${r.detail})` : ""} : ${r.amount}`,
          ),
          `${amounts.totalLabel} : ${amounts.total}`,
          "",
        ]
      : []),
    ...(body.info ? [body.info, ""] : []),
    ...(body.action ? [`${body.action.label} :`, body.action.url, ""] : []),
    ...(body.notes ?? []),
    ...(body.notes?.length ? [""] : []),
    "--",
    `${brand.name} · ${body.footer}`,
  ].join("\n");

  const paragraph = (content: string, color = c.text, size = 16, extra = "") =>
    `<p style="margin:0 0 16px;font-family:${FONT};font-size:${size}px;line-height:1.5;color:${color};${extra}">${content}</p>`;

  const badge = body.badge
    ? `<p style="margin:0 0 16px;"><span style="display:inline-block;padding:6px 14px;border-radius:16px;background:${SUCCESS.background};color:${SUCCESS.text};font-family:${FONT};font-size:14px;font-weight:bold;">${e(body.badge)}</span></p>`
    : "";

  const cell = (content: string, align: "left" | "right", extra = "") =>
    `<td align="${align}" style="padding:12px 16px;font-family:${FONT};font-size:16px;line-height:1.4;color:${c.text};${extra}">${content}</td>`;
  const amountsTable = amounts
    ? `<p style="margin:8px 0 8px;font-family:${FONT};font-size:13px;font-weight:bold;letter-spacing:0.08em;text-transform:uppercase;color:${c.header};">${e(amounts.title)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border:1px solid ${c.outline};border-radius:12px;border-collapse:separate;">
${amounts.rows
  .map(
    (r) =>
      `<tr>${cell(
        `<strong><span style="color:${c.header};">${e(r.label)}</span> ${e(r.value)}</strong>${
          r.detail ? `<br><span style="font-size:14px;color:${c.muted};">${e(r.detail)}</span>` : ""
        }`,
        "left",
        `border-bottom:1px solid ${c.outline};`,
      )}${cell(`<strong>${e(r.amount)}</strong>`, "right", `white-space:nowrap;border-bottom:1px solid ${c.outline};`)}</tr>`,
  )
  .join("\n")}
<tr>${cell(`<strong>${e(amounts.totalLabel)}</strong>`, "left", `background:${c.tint};color:${c.onTint};border-radius:0 0 0 12px;`)}${cell(
        `<strong style="font-size:20px;">${e(amounts.total)}</strong>`,
        "right",
        `white-space:nowrap;background:${c.tint};color:${c.onTint};border-radius:0 0 12px 0;`,
      )}</tr>
</table>`
    : "";

  const info = body.info
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;"><tr>
<td style="padding:12px 16px;border-radius:12px;background:${c.infoBackground};font-family:${FONT};font-size:15px;line-height:1.5;color:${c.onInfo};">&#128197;&nbsp; ${e(body.info)}</td>
</tr></table>`
    : "";

  const button = body.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr>
<td style="border-radius:20px;background:${c.button};">
<a href="${e(body.action.url)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:bold;color:${c.onButton};text-decoration:none;border-radius:20px;">${e(body.action.label)}</a>
</td></tr></table>
${paragraph(e(body.action.url), c.muted, 13, "word-break:break-all;")}`
    : "";

  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${e(body.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${c.background};">
${body.preview ? `<div style="display:none;max-height:0;overflow:hidden;">${e(body.preview)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.background};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${c.card};border-radius:16px;border:1px solid ${c.outline};">
<tr><td style="padding:16px 24px;background:${c.header};border-radius:16px 16px 0 0;">
<p style="margin:0;font-family:${FONT};font-size:20px;font-weight:bold;color:${c.onHeader};">${e(brand.name)}</p>
</td></tr>
<tr><td style="padding:24px;">
${badge}
${body.greeting ? paragraph(e(body.greeting)) : ""}
${body.paragraphs.map((p) => paragraph(e(p))).join("\n")}
${amountsTable}
${info}
${button}
${(body.notes ?? []).map((note) => paragraph(e(note), c.muted, 14)).join("\n")}
</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid ${c.outline};">
${paragraph(`${e(brand.name)} · ${e(body.footer)}`, c.muted, 13)}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject: body.subject, text, html };
}
