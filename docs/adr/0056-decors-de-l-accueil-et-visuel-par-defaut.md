# 0056. Décors de l'accueil et visuel par défaut des producteurs

- Statut : accepté
- Date : 2026-12-03
- Modifié : 2026-12-05 (fiche #201, carotte d'origine : voir « Révision » en fin de document)

## Contexte

La maquette de l'accueil (fiche #182, suite de l'ADR 0054) montre une carotte dessinée dans le
bandeau, de petits décors végétaux (feuilles, pommes de terre, touffe d'herbe) autour du bandeau
et au-dessus du pied de page, et des blocs aux coins peu arrondis. Les cartes des producteurs
sans photo restaient vides, ce qui casse l'alignement de la grille.

## Décision

1. **Carotte et décors en SVG écrit à la main** (`src/ui/pages/HomeDecorations.tsx`), aux
   couleurs du thème de l'AMAP : la carotte prend un ton moyen de la couleur primaire (moitié
   `primary`, moitié `inversePrimary`), les feuilles la secondaire, les pommes de terre la
   tertiaire ; les traits sont ces couleurs mélangées à `onSurface`. Aucune couleur en dur.
2. La carotte est l'**illustration par défaut du bandeau** : si l'AMAP a choisi une image de
   bandeau, l'image la remplace. Le halo clair du fond est centré sur la carotte, avec les mêmes
   variables CSS que sa position : il la suit à toutes les largeurs.
3. Tous les dessins sont **décoratifs** : `aria-hidden`, `focusable="false"`, sans clic
   (`pointer-events: none`). Ils restent dans les marges, jamais sur un texte ; le gabarit du
   site coupe ce qui déborde (`overflow-x: clip`), sans défilement horizontal. Sur téléphone, les
   décors sont masqués et la carotte se couche dans le coin du bandeau, sous le texte.
4. **Coins** : 12 px pour les blocs de l'accueil (bandeau, billet, pancarte), 8 px pour les
   cartes des producteurs et l'image du billet, au lieu de 16 à 32 px : des blocs, pas des bulles.
5. **Visuel par défaut des producteurs** : un producteur sans photo prend le visuel choisi par
   l'AMAP dans « Réglages » (colonne `amap.default_producer_photo_url`, image envoyée et
   ré-encodée comme une photo de producteur, journalisée), sinon le panier en osier de Pomme,
   servi tel quel depuis `public/illustrations/`. Ce panier est recadré pour que son cercle
   coloré fasse 75 % de la largeur, comme les autres visuels. Choix fait par le serveur
   (`producerIllustration`, dans `domain/`). Le visuel par défaut ne montre pas ce
   producteur-là : il est décoratif (texte alternatif vide).

## Pourquoi

- Du SVG plutôt que des images : le dessin suit le thème de chaque AMAP, en clair comme en
  sombre, reste net à toutes les tailles et ne coûte aucun fichier à charger.
- Les couleurs du thème, même pour une carotte : c'est la règle du projet (ADR 0004), et chaque
  AMAP garde ainsi un site cohérent. Écarté : des couleurs fixes « naturelles », qui jureraient
  avec une AMAP aux couleurs froides.
- Le panier dans `public/` plutôt que dans le stockage : il doit exister partout (développement,
  tests, nouvelle AMAP) sans dépôt préalable. L'adresse `/illustrations` est donc réservée
  (ADR 0001).
- Un visuel par AMAP plutôt qu'un seul pour la plateforme : chaque AMAP a sa charte.

## Conséquences

- ~~Une AMAP aux couleurs inhabituelles aura une carotte de sa couleur primaire : c'est voulu.~~
  Remplacé par la révision ci-dessous.
- En mode sombre, les visuels des producteurs (fond clair dans l'image) restent des carrés clairs :
  c'est déjà le cas des photos envoyées par les AMAP.
- La capture de l'accueil change : références à régénérer (étiquette `captures`).

## Révision : la carotte d'origine (fiche #201)

La carotte redessinée en SVG ne ressemblait pas à l'illustration de la maquette (fanes
différentes, trait trop régulier, sans l'aspect dessiné à la main). Elle est remplacée par
l'**illustration d'origine**, fournie en SVG par le porteur du projet.

- **Fichier statique** `public/illustrations/carrot.svg`, affiché par `<img alt="">` (décoratif),
  dans la même boîte qu'avant : même place, même taille, même débordement. Le dessin est déjà
  en biais. Tracé intégré **sans retouche** ; seuls l'étiquette `role="img"`/`aria-label` (inutile
  pour une image décorative, et qui nommait une AMAP) ont été retirés. Fichier relu : ni script, ni
  lien, ni ressource externe (seuls des dégradés internes). 22 Ko : pas d'optimisation SVGO, le
  gain ne vaut pas le risque d'altérer le tracé.
- **Couleurs fixes : exception assumée** à la règle « jamais de couleur en dur » (point 1 et
  ADR 0004). Une carotte prend les couleurs d'une carotte : une AMAP au thème rose n'aurait pas de
  carotte rose. Les couleurs du dessin sont les mêmes pour toutes les AMAP, en clair et en sombre.
  Les petits décors végétaux, eux, gardent les couleurs du thème.
- **Mode sombre** : l'orange plein et le trait brun restent lisibles sur le fond du bandeau
  (vérifié sur des fonds verts clairs et sombres) ; le halo clair du fond, aux couleurs du thème,
  reste derrière la carotte. Aucun contour ajouté.
- Un SVG déposé par un admin reste refusé (`domain/images.ts`) : ici, le fichier est relu et
  versionné dans le dépôt, il ne vient pas d'un utilisateur.
