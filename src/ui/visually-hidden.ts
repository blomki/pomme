/**
 * Masque un élément à l'écran tout en le laissant lisible par les lecteurs d'écran.
 *
 * Valeurs en pixels écrites en toutes lettres (« 1px ») : dans le `sx` de MUI, un nombre entre 0
 * et 1 est une fraction (`width: 1` vaut 100 %) et une marge est comptée en unités d'espacement
 * (`margin: -1` vaut -8 px). Avec ces nombres, l'élément « masqué » prenait toute la largeur et
 * faisait défiler la page horizontalement (fiche #141).
 */
export const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  padding: 0,
  margin: "-1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;
