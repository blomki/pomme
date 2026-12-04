/**
 * Recherche dans une liste de noms (fiches #192 et #197) : sans tenir compte des majuscules ni
 * des accents, chaque mot tapé doit se trouver dans le libellé (« cam dur » trouve
 * « Camille Durand »).
 */

/** Forme comparable d'un texte : minuscules, sans accents, espaces simples. */
export function searchKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("fr")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/\s+/g, " ")
    .trim();
}

/** Le libellé correspond à la saisie : chaque mot de la saisie y figure. Saisie vide : oui. */
export function matchesSearch(label: string, query: string): boolean {
  const haystack = searchKey(label);
  return searchKey(query)
    .split(" ")
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}
