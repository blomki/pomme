# 0060. Arrondis plafonnés à 12 px

- Statut : accepté
- Date : 2026-12-04

## Contexte

Certains blocs avaient des coins très arrondis (jusqu'à 48 px), qui leur donnaient un air de
« bulle ». Ama souhaite qu'aucun arrondi ne dépasse 12 px, celui des cartes, dans toute
l'application.

La cause principale : dans un `sx`, MUI **multiplie** un nombre par `theme.shape.borderRadius`
(12 px chez nous). `borderRadius: 4` donnait donc 48 px, `borderRadius: 3` 36 px. S'y ajoutaient
des valeurs en dur (`"16px"`, `"24px"`) et l'échelle M3 du thème (16, 28 px, pilule).

## Décision

Une seule échelle d'arrondis, `SHAPE` dans `src/ui/theme/create-theme.ts` :

| Jeton        | Valeur | Usage                                                     |
| ------------ | ------ | --------------------------------------------------------- |
| `extraSmall` | 4 px   | champs de saisie, infobulles, petites barres              |
| `small`      | 8 px   | puces (statuts compris), étiquettes, images dans un texte |
| `medium`     | 12 px  | cartes, dialogues, boutons, encadrés, snackbar : maximum  |
| `circle`     | 50 %   | vrais cercles seulement (pastilles, numéros d'étape)      |

Les formes pilule (boutons, puces, éléments de menu, interrupteur) disparaissent elles aussi. Les
e-mails suivent la même règle.

## Pourquoi

- Les jetons sont des chaînes en px (`"12px"`) : une chaîne n'est jamais multipliée par MUI, ce
  qui supprime le piège à la source.
- On garde les fonctionnalités de MUI : `shape.borderRadius` vaut 12 px, donc le raccourci
  `borderRadius: 1` (ou `0.5`) dans un `sx` reste permis. ESLint (`no-restricted-syntax`) refuse
  un nombre au-delà de 1 et toute valeur écrite en dur (`"16px"`) : on ne peut plus réintroduire
  un arrondi hors de l'échelle par mégarde.
- Un test parcourt les surcharges du thème et vérifie qu'aucun arrondi ne dépasse 12 px ; un
  autre fait de même pour les e-mails.
- Material Design 3 met ses cartes à 12 px (jeton « medium ») ; ses arrondis plus grands
  (16 px, 28 px pour les dialogues, pilule pour les boutons et puces) sont écartés.
- Écarté : garder les boutons et puces en pilule. Ama a demandé « toute l'application » ; le
  choix reste facile à revenir sur, en une ligne du thème.

## Conséquences

- L'allure est plus sobre que celle de Material Design 3 par défaut.
- Les captures de référence changent (workflow « Mettre à jour les captures »).
- Nouveau composant : choisir un jeton `SHAPE` (ou `borderRadius: 1` au plus dans un `sx`).
