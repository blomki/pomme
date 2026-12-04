/**
 * Noms affichés d'une personne (fiche #185).
 *
 * Le site public montre l'amapien connecté par son prénom et l'initiale de son nom
 * (« Camille D. ») : assez pour se reconnaître, sans afficher le nom complet en grand en haut
 * de chaque page. Le nom complet reste donné aux lecteurs d'écran.
 */

/**
 * Mots placés avant un nom de famille qu'on saute pour l'initiale : « Charles de Gaulle » donne
 * « Charles G. », comme on l'écrirait à la main. Une particule à majuscule qui fait partie du nom
 * (« Le Goff », « De Smet ») est gardée : on ne saute que les particules en minuscules.
 */
const PARTICLES = new Set(["de", "du", "des", "d'", "d’", "van", "von", "der", "den", "le", "la"]);

/** Première lettre du nom, en majuscule (« éluard » donne « É »), après les particules. */
function lastNameInitial(lastName: string): string {
  let rest = lastName.trim();
  for (;;) {
    // « d'Artagnan » : la particule est collée au nom par l'apostrophe.
    const elided = /^(d['’])(.+)$/u.exec(rest);
    if (elided && elided[2]) {
      rest = elided[2];
      continue;
    }
    const [word, ...others] = rest.split(/\s+/u);
    if (word && others.length > 0 && PARTICLES.has(word)) {
      rest = others.join(" ");
      continue;
    }
    break;
  }
  // Première lettre (et non premier caractère) : saute un tiret ou une apostrophe égarés.
  const letter = /\p{L}/u.exec(rest)?.[0];
  return letter ? letter.toLocaleUpperCase("fr") : "";
}

/** « Camille D. » ; le prénom seul quand le nom est vide ; le nom seul sans prénom. */
export function abbreviatedName(firstName: string, lastName: string): string {
  const first = firstName.trim().replace(/\s+/gu, " ");
  const initial = lastNameInitial(lastName);
  if (!initial) return first;
  if (!first) return lastName.trim().replace(/\s+/gu, " ");
  return `${first} ${initial}.`;
}

/** « Camille Durand » : prénom et nom, sans espaces en trop. */
export function fullName(firstName: string, lastName: string): string {
  return [firstName, lastName]
    .map((part) => part.trim().replace(/\s+/gu, " "))
    .filter(Boolean)
    .join(" ");
}
