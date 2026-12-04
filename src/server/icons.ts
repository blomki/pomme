import { getIconData, iconToSVG } from "@iconify/utils";

import { ICON_PREFIX, isIconId } from "@/domain/banner-images";
import { matchesSearch } from "@/domain/search";

/**
 * Icônes Material Symbols (fiche #198, ADR 0062), lues dans le paquet
 * `@iconify-json/material-symbols`, côté serveur seulement : aucun appel à l'API d'Iconify ni à
 * un autre tiers. Le jeu complet (plusieurs mégaoctets) n'est chargé qu'à la première demande ;
 * les pages ne reçoivent que le dessin des icônes utilisées.
 */

/** Dessin d'une icône : contenu SVG (couleur du texte, `currentColor`) et proportions. */
export type IconSvg = { id: string; body: string; viewBox: string };

type Collection = Parameters<typeof getIconData>[0];
let collection: Promise<Collection> | null = null;
const load = () => {
  collection ??= import("@iconify-json/material-symbols").then((m) => m.icons as Collection);
  return collection;
};

/** Dessin de l'icône `material-symbols:nom`, ou null si elle n'existe pas. */
export async function iconSvg(id: string): Promise<IconSvg | null> {
  if (!isIconId(id)) return null;
  const data = getIconData(await load(), id.slice(ICON_PREFIX.length));
  if (!data) return null;
  const svg = iconToSVG(data);
  return { id, body: svg.body, viewBox: svg.attributes.viewBox };
}

/**
 * Icônes dont le nom correspond à la recherche (mots anglais du jeu : « egg », « home »…), sans
 * les variantes de style (contour, plein, arrondi, pointu) pour ne pas montrer quatre fois la
 * même icône. Au plus `limit`, par nom.
 */
export async function searchIcons(query: string, limit = 60): Promise<IconSvg[]> {
  const icons = await load();
  const names = Object.keys(icons.icons)
    .filter((name) => !/-(outline|rounded|sharp)(-|$)/.test(name))
    .filter((name) => matchesSearch(name.replaceAll("-", " "), query))
    .sort((a, b) => a.length - b.length || a.localeCompare(b))
    .slice(0, limit);
  const found = await Promise.all(names.map((name) => iconSvg(`${ICON_PREFIX}${name}`)));
  return found.filter((icon): icon is IconSvg => icon !== null);
}
