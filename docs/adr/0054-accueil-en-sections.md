# 0054. Accueil du site public en sections

- Statut : accepté
- Date : 2026-12-02

## Contexte

L'accueil du site public (story H2, ADR 0033, point 7) affichait le texte riche de la page
« Accueil », puis des blocs empilés (prochaine distribution, adhésion, producteurs, dernier
billet). La maquette de l'accueil est bien plus riche : un bandeau illustré sur un fond dégradé, le
billet du blog mis en avant, la prochaine distribution en forme de page de calendrier, des cartes
de producteurs. L'éditeur de texte ne permet pas cette mise en page, et laisser l'admin la composer
lui-même risquerait de casser le design (fiche #174).

## Décision

1. **Des sections conçues par l'application, dans un ordre fixe** : bandeau d'accueil, billet mis
   en avant, prochaine distribution, producteurs (`HOME_SECTION_KEYS`,
   `src/domain/home-sections.ts`). L'admin remplit le contenu et choisit d'afficher ou de masquer
   chaque section ; il ne change ni l'ordre ni la mise en page.
2. **Un seul contenu saisi, le bandeau** : titre, sous-titre, illustration (envoyée comme les
   autres images, ADR 0022) et son texte alternatif, facultatif (l'illustration est souvent
   décorative). Vides, le titre reprend le nom de l'AMAP et le sous-titre le résumé de la page,
   sinon le début de son ancien texte.
3. **Les trois autres sections se remplissent toutes seules** : dernier billet publié du blog
   (image, titre, résumé, « Lire la suite »), prochaine distribution (date en grand, jour, heure,
   lieu, bouton « Rejoindre l'AMAP »), une carte par producteur actif (catégorie en pastille,
   distance saisie dans la fiche du producteur, illustration entière, nom, description courte).
   Sans billet ni producteur, la section ne s'affiche pas ; sans distribution prévue, la carte le
   dit et garde le bouton d'adhésion.
4. **Rangement : une colonne `page.home_sections` (JSON)**, remplie pour l'accueil seulement
   (contrainte `page_home_sections`). Le serveur la valide avec `parseHomeSections` avant de
   l'enregistrer ; à la lecture, `readHomeSections` complète ce qui manque sans jamais refuser.
   Vide (accueil jamais réglé) : toutes les sections, bandeau par défaut.
5. **Dans l'admin**, l'éditeur de la page « Accueil » remplace le texte riche et l'image principale
   par le formulaire « Sections de l'accueil ». Titre, résumé, partage et publication restent ; les
   sections partent avec le reste de la page (`savePageAction`). Les autres pages gardent
   l'éditeur de texte.
6. **Couleurs du thème seulement** (rôles M3) : le bandeau passe de `primary` à un mélange de
   `primary` et `primaryContainer`, le billet est sur `secondaryContainer`, la pastille des
   producteurs sur `tertiary`. Les couleurs de l'AMAP et le mode sombre suivent d'eux-mêmes.
7. **L'accueil est plus large** que les pages de texte (1 280 px au lieu de 760) : quatre cartes de
   producteurs tiennent sur une ligne.

## Pourquoi

- **Une mise en page fixe** garde un accueil lisible et accessible quel que soit le contenu : un
  seul titre de niveau 1, des sections titrées, des contrastes vérifiés par le thème.
- **Une colonne JSON plutôt qu'une table** : quatre sections, un seul jeu de champs, toujours lus
  ensemble avec la page ; une table de plus n'apporterait que des jointures.
- **Le sous-titre reprend l'ancien texte** : les AMAP qui avaient écrit leur accueil ne perdent pas
  leur message le jour de la mise à jour.
- **Pas de bouton « + » sur les cartes de producteurs**, contrairement à la maquette : il n'ouvrait
  rien d'utile, et un bouton sans action trompe la navigation au clavier.

## Conséquences

- Une nouvelle section demande du code (domaine, formulaire, affichage) : c'est voulu, l'admin ne
  compose pas la page.
- Le texte riche de l'accueil reste en base mais ne s'affiche plus (sauf comme sous-titre par
  défaut) ; il sert encore de description de partage si le résumé est vide.
- Les décors de la maquette (feuilles, pommes de terre) ne sont pas repris : ils pourront venir
  plus tard, comme images propres à l'AMAP. En-tête et pied de page : fiche suivante (#175).
