# 0057. Fond de papier, en-têtes blancs et nom de la personne connectée

- Statut : accepté
- Date : 2026-12-04

## Contexte

Fiche #185. Le site public d'une AMAP montrait « Connexion » et « Rejoindre l'AMAP » même à un
amapien déjà connecté. Les pages avaient un fond uni ; on veut un fond « papier », plus
chaleureux, teinté par la couleur de l'AMAP, sur toutes les pages (site public et espaces), avec
des en-têtes blancs qui s'en détachent.

## Décision

1. **Nom de la personne connectée.** Le gabarit du site public lit la session
   (`getPublicViewer`, mise en cache le temps de la requête) : connecté, le bouton du haut
   affiche « Prénom N. » (`abbreviatedName` dans `src/domain/person-name.ts`) et mène à
   l'espace famille de cette AMAP, sinon à l'espace habituel du compte (`publicSiteSpacePath`,
   même règle qu'après la connexion). Son nom accessible est complet et commence par le texte visible
   (WCAG 2.5.3, vérifié par axe) : « Camille D., mon espace (Camille Durand) ». La pancarte de l'accueil n'affiche plus « Rejoindre l'AMAP ».
2. **Fond de papier.** Une tuile grise de 512 px (`public/textures/papier.webp`, 30 ko), tirée
   d'une photo de papier aquarelle (kiwihug sur Unsplash) par `scripts/make-paper-tile.mjs`,
   est posée une seule fois sur `body` (`MuiCssBaseline` du thème), sur la couleur
   `surface` du thème, en `background-blend-mode: hard-light`.
3. **En-têtes blancs** : `surfaceContainerLowest` (blanc en clair, la surface la plus sombre en
   sombre). Pieds de page, barres du bas, tiroirs et colonnes de menu gardent leur fond uni.

## Pourquoi

- **Une tuile neutre, la couleur en CSS** : changer la couleur de l'AMAP change la teinte du
  papier, sans fabriquer d'image par AMAP.
- **« hard-light » et non « multiply »** : la tuile est centrée sur le gris moyen. En
  « hard-light », 50 % ne change rien, un peu plus sombre assombrit, un peu plus clair
  éclaircit. Le grain se voit ainsi en clair (petites ombres) comme en sombre (petites
  lumières). « multiply », proposé dans la fiche, ne peut qu'assombrir : presque invisible sur
  un fond sombre, il aurait demandé une seconde tuile ou un pseudo-élément pour le mode sombre.
  « soft-light » et « overlay » ne font presque rien sur un fond très clair.
- **Tuile recréée, pas la photo** : répétée telle quelle, la photo montrerait ses bords et son
  vignetage. Le script ne garde que le grain (photo moins sa version floue), le rend
  raccordable (mélange avec une copie décalée d'une demi-tuile, sur une bande étroite au bord
  pour ne pas répéter les motifs, contraste recompensé), écrête les poussières isolées (elles
  reviendraient à la même place à chaque tuile) et le recentre sur 128, avec un écart type de
  2,2 niveaux. WebP qualité 95 : plus bas, la compression efface le grain ; sans perte, la
  tuile pèse le triple.
- **Bruit SVG `feTurbulence`** (écarté) : sans fichier, mais un filtre recalculé sur toute la
  page coûte à l'affichage et son rendu varie selon les navigateurs ; le grain d'une vraie
  photo est aussi plus naturel.
- **Lien vers l'espace famille d'abord** : on vient du site de son AMAP, c'est là qu'on
  commande ; un référent ou un producteur qui n'y est pas amapien retrouve son espace habituel.

## Conséquences

- Contraste : le grain fait varier le fond de 1 à 2 % ; le texte (`onSurface`, ton 10 ou 90)
  garde une marge très large au-dessus de 4,5:1. À vérifier si une AMAP choisit un jour une
  surface moins claire.
- Toute nouvelle page profite du papier sans rien faire ; un conteneur de page qui pose son
  propre `bgcolor` le masque : à éviter, sauf pour les cartes et les barres.
- `textures` rejoint les adresses réservées (ADR 0001).
- Le site public lit désormais la session : une lecture de plus par page pour un visiteur
  connecté, aucune sans connexion.
- Refaire la tuile : télécharger la photo, `node scripts/make-paper-tile.mjs photo.jpg`
  (variable `GRAIN_STD` pour un grain plus ou moins marqué).
