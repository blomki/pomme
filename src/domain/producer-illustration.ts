/**
 * Visuel d'un producteur sur l'accueil du site public (fiche #182).
 *
 * Un producteur sans photo n'a pas une carte vide : il prend le visuel par défaut choisi par
 * l'AMAP dans ses réglages, ou, à défaut, celui de Pomme (un panier en osier sur un cercle vert,
 * cadré comme les autres illustrations : un cercle de 75 % de la largeur, au centre).
 */

/** Visuel par défaut de Pomme, servi tel quel depuis `public/` (fichier statique). */
export const DEFAULT_PRODUCER_ILLUSTRATION = "/illustrations/producteur-par-defaut.webp";

/**
 * L'image à montrer pour un producteur : sa photo, sinon le visuel par défaut de l'AMAP, sinon
 * celui de Pomme. `isDefault` dit si c'est un visuel par défaut : il ne montre pas ce
 * producteur-là, il est donc décoratif (texte alternatif vide).
 *
 * @example producerIllustration(null, null)
 * // { url: "/illustrations/producteur-par-defaut.webp", isDefault: true }
 */
export function producerIllustration(
  photoUrl: string | null,
  amapDefaultUrl: string | null,
): { url: string; isDefault: boolean } {
  if (photoUrl) return { url: photoUrl, isDefault: false };
  return { url: amapDefaultUrl || DEFAULT_PRODUCER_ILLUSTRATION, isDefault: true };
}
