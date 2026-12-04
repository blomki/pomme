/**
 * Mentions légales proposées à chaque AMAP (fiche « mentions légales préremplies »).
 *
 * La page « Mentions légales » est créée vide, en brouillon, avec chaque AMAP (ADR 0033). Pour
 * que l'admin n'ait pas à tout rédiger, l'éditeur lui propose ce texte : les obligations de la
 * loi pour la confiance dans l'économie numérique (LCEN, article 6) et l'information due aux
 * personnes par le RGPD (articles 13 et 14). Il reprend les modèles de docs/rgpd/.
 *
 * Ce qui est commun à toutes les AMAP (hébergeur, prestataires, cookies) est écrit ici. Ce que
 * seule l'AMAP connaît (association ou collectif, adresse, directeur de la publication, durées
 * de conservation)
 * est laissé entre crochets, « [à compléter : …] » : la page ne peut pas être publiée tant qu'il
 * en reste (voir hasPlaceholders).
 */

import { richTextPlain, type RichBlock, type RichDoc, type RichInline } from "./pages";

/** Marque des passages à remplir par l'AMAP. */
export const PLACEHOLDER_MARK = "[à compléter";

/** Hébergeur de Pomme (ADR 0008), d'après ses mentions légales (vérifiées en décembre 2026). */
export const HOST = {
  name: "Clever Cloud SAS",
  address: "4 rue Voltaire, 44000 Nantes, France",
  phone: "+33 2 85 52 07 69",
  website: "https://www.clever-cloud.com",
} as const;

const text = (value: string): RichInline => ({ type: "text", text: value });
const bold = (value: string): RichInline => ({
  type: "text",
  text: value,
  marks: [{ type: "bold" }],
});
const link = (value: string, href: string): RichInline => ({
  type: "text",
  text: value,
  marks: [{ type: "link", href }],
});
const p = (...content: RichInline[]): RichBlock => ({ type: "paragraph", content });
const h2 = (value: string): RichBlock => ({ type: "heading", level: 2, content: [text(value)] });
const ul = (...items: RichInline[][]): RichBlock => ({
  type: "bulletList",
  content: items.map((content) => ({ type: "listItem", content: [p(...content)] })),
});

/**
 * Texte proposé pour la page « Mentions légales » d'une AMAP. Le nom et l'adresse de contact
 * de l'AMAP sont repris de ses réglages ; une adresse absente reste à compléter. Le nom est
 * écrit tel quel (« AMAP de Cambremer », « Les Hommes de terre ») : pas de « l'AMAP » devant,
 * qui doublerait le mot dans le premier cas.
 */
export function defaultLegalNotice(amap: { name: string; contactEmail: string | null }): RichDoc {
  const name = amap.name.trim();
  const email = amap.contactEmail?.trim() ?? "";
  const contact = email
    ? link(email, `mailto:${email}`)
    : text("[à compléter : adresse email de contact]");

  return {
    type: "doc",
    content: [
      h2("Éditeur du site"),
      // Une AMAP n'est pas toujours une association : un collectif sans statut a pour éditeur
      // la personne qui en répond (directeur ou directrice de la publication).
      p(
        text(
          `Ce site est édité par ${name}, [à compléter : « association loi 1901 déclarée sous ` +
            "le numéro RNA W… » ou « collectif non déclaré, représenté par sa directrice ou " +
            "son directeur de la publication »].",
        ),
      ),
      p(
        text(
          "Adresse : [à compléter : siège de l'association, ou adresse de la personne " +
            "directrice de la publication].",
        ),
      ),
      p(text("Contact : "), contact, text(".")),
      p(
        text(
          "Directeur ou directrice de la publication : [à compléter : nom et fonction, par " +
            "exemple la présidence de l'association].",
        ),
      ),

      h2("Hébergement"),
      p(
        text("Le site et l'espace des adhérents fonctionnent avec l'application Pomme. Ils sont "),
        text(`hébergés en France par ${HOST.name}, ${HOST.address}, téléphone ${HOST.phone}, `),
        link("www.clever-cloud.com", HOST.website),
        text("."),
      ),

      h2("Vos données personnelles"),
      p(
        text(`${name} est responsable des données de ses adhérents. L'AMAP les utilise `),
        text("pour gérer les adhésions, les commandes, les chèques et les permanences, et "),
        text("ne les utilise pour rien d'autre : ni vente, ni publicité."),
      ),
      ul(
        [
          bold("Votre compte et votre foyer"),
          text(" : nom, prénom, adresse email, téléphone si vous le donnez, dates d'adhésion."),
        ],
        [
          bold("Vos commandes et vos chèques"),
          text(" : produits, quantités, montants, numéros des chèques. "),
          text("Nous ne gardons jamais vos coordonnées bancaires."),
        ],
        [
          bold("Vos permanences"),
          text(" : vos indisponibilités et vos permanences, pour organiser les distributions."),
        ],
        [
          bold("Votre demande d'adhésion"),
          text(" si vous remplissez « Nous rejoindre », pour vous recontacter."),
        ],
        [
          bold("La sécurité de votre compte"),
          text(" : vos connexions (appareil, adresse IP), pour bloquer les abus."),
        ],
      ),
      p(
        text("Seuls les administrateurs de l'AMAP, les référents et les producteurs concernés "),
        text("voient ces données. Aucune autre AMAP n'y a accès."),
      ),
      p(
        text("Elles sont stockées en France chez Clever Cloud, avec une copie de sauvegarde "),
        text("chiffrée chez Scaleway (Paris). Les emails sont envoyés par Brevo (France). "),
        text("Les formulaires sont protégés des robots par Friendly Captcha (Union européenne), "),
        text("et les erreurs de l'application sont suivies par Sentry (Union européenne), sans "),
        text("aucune donnée personnelle."),
      ),
      p(
        text("Durée de conservation : votre compte, pendant votre adhésion puis "),
        text("[à compléter : durée] ; vos commandes et vos chèques, "),
        text("[à compléter : durée de conservation comptable] ; une demande d'adhésion sans "),
        text("suite, [à compléter : durée]."),
      ),
      p(
        text("Cookies : le site n'utilise que les cookies nécessaires à la connexion. Aucun "),
        text("cookie de mesure d'audience ni de publicité : aucun consentement n'est demandé."),
      ),
      p(
        text("Vous pouvez demander à voir vos données, à les corriger, à les recevoir dans un "),
        text("fichier ou à les faire effacer, en écrivant à "),
        contact,
        text(". Si vous pensez que vos droits ne sont pas respectés, vous pouvez vous adresser "),
        text("à la CNIL ("),
        link("www.cnil.fr", "https://www.cnil.fr"),
        text(")."),
      ),

      h2("Contenus"),
      p(
        text(`Les textes et les photos du site appartiennent à ${name} ou aux `),
        text("producteurs qui les ont fournis. Merci de nous demander avant de les réutiliser."),
      ),
    ],
  };
}

/** Le texte contient encore un passage « [à compléter : …] » (ou plusieurs). */
export function hasPlaceholders(doc: RichDoc): boolean {
  // Sur le texte brut : un passage coupé en morceaux (une partie en gras) est trouvé aussi.
  return richTextPlain(doc).includes(PLACEHOLDER_MARK);
}
