# 0054. Accueil du site public en sections

- Statut : accepté
- Date : 2026-12-02

## Contexte

L'accueil du site public était une page comme les autres (ADR 0033) : un texte riche saisi par
l'admin, puis des blocs empilés (distribution, producteurs, billet). La maquette de l'accueil
demande bien plus : un bandeau illustré sur fond dégradé, le billet et la prochaine distribution
côte à côte, un calendrier, des cartes de producteurs avec catégorie et distance. L'éditeur de
texte ne sait pas faire cette mise en page, et lui en donner les moyens permettrait aussi de la
casser.

## Décision

1. **L'accueil est une suite de sections conçues par l'application**, dans un ordre fixe :
   bandeau, billet mis en avant, prochaine distribution, producteurs (`src/domain/home-sections.ts`).
2. **L'admin ne remplit que le contenu** : titre, texte et illustration du bandeau, et un
   interrupteur « Afficher » par section. Les trois autres sections sont **remplies par
   l'application** : le dernier billet publié du blog, la prochaine distribution, les producteurs
   actifs (catégorie, distance et description courte de leurs fiches).
3. **Stockage : une colonne JSON `page.home_sections`**, utilisée par la seule page d'accueil.
   Elle est lue par `readHomeSections` : une clé absente ou mal formée prend sa valeur par
   défaut (section affichée, bandeau sans texte propre). Le serveur contrôle les longueurs et
   l'origine de l'illustration (le stockage de Pomme, comme les images des pages).
4. **Repli du bandeau** : sans titre, le nom de l'AMAP ; sans texte, le résumé de la page.
5. Dans l'éditeur, la page « Accueil » remplace le texte et l'image principale par le formulaire
   des sections. Titre, résumé, partage et publication ne changent pas. Les autres pages gardent
   l'éditeur de texte.
6. **Couleurs du thème seulement** (ADR 0004) : bandeau en couleur secondaire, billet en
   `primaryContainer`, calendrier en surface, pastilles de catégorie en primaire. Chaque AMAP
   garde donc ses couleurs.

## Pourquoi

- **Des sections fixes plutôt qu'un constructeur de pages** : c'est fidèle à la maquette, l'admin
  ne peut pas casser le design, et un formulaire est plus simple à remplir qu'une mise en page.
- **Une colonne JSON plutôt qu'une table** : une seule page d'accueil par AMAP, quelques champs,
  toujours lus avec la page. Ajouter une section revient à ajouter une clé et sa valeur par
  défaut, sans migration de données.
- **Le billet vient du blog** plutôt que d'un champ à remplir : le blog existe déjà (sous-pages),
  l'admin n'a rien à saisir deux fois.

## Conséquences

- Le texte riche de l'accueil n'est plus affiché ; il reste en base, pour le cas où une section
  « texte libre » serait ajoutée.
- L'image de partage de l'accueil est son image principale, sinon l'illustration du bandeau,
  sinon le logo.
- L'en-tête et le pied de page du site public suivent dans la fiche #175.
- Les décors de la maquette (feuilles, pommes de terre) pourront venir plus tard comme images
  propres à l'AMAP.
