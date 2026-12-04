# 0062. Icônes des bandeaux, intégrées à l'application

- Statut : accepté
- Date : 2026-12-04

## Contexte

Fiche #198. Chaque famille d'écrans (tableau de bord, foyers, producteurs, planning, argent,
communication) a un visuel de bandeau (story S14, ADR 0049) : une image déposée par l'admin, ou
le logo de l'AMAP. Trouver six images est fastidieux ; on veut pouvoir choisir une icône.

## Décision

1. **Jeu Material Symbols seulement** (cohérent avec Material Design 3), lu dans le paquet
   `@iconify-json/material-symbols` (Apache-2.0) avec `@iconify/utils` (MIT). **Aucun appel à
   l'API d'Iconify** ni à un autre tiers, ni depuis le navigateur ni depuis le serveur.
2. **Côté serveur seulement** (`src/server/icons.ts`) : le jeu (16 000 icônes, 9 Mo) n'est
   chargé qu'à la première demande. Le sélecteur de l'admin cherche par une Server Action ; les
   pages ne reçoivent que le dessin (contenu SVG, `currentColor`) des icônes utilisées, calculé
   par le gabarit de l'espace (`bannerSource`).
3. **Stockage dans `amap.banner_images`**, par famille : une simple adresse (image, comme
   avant, sans reprise) ou `{ "icon": "material-symbols:…" }`. Lecture tolérante
   (`readBannerVisual`). L'identifiant est contrôlé (`isIconId`, forme) puis cherché dans le jeu.
4. **Image ou icône, un seul des deux** : choisir l'un remplace l'autre ; une image remplacée
   par une icône est supprimée du stockage après la transaction. « Retirer » rend le logo.
5. **Aux couleurs de l'AMAP** : l'icône est dessinée dans la couleur primaire du thème (rôle M3),
   sur la surface du thème, en clair comme en sombre. Décorative (`aria-hidden`).
6. **Sélecteur accessible** : recherche (noms anglais du jeu), résultats en groupe de boutons
   radio (une seule icône joignable par Tab, flèches pour choisir, Entrée pour enregistrer),
   nombre de résultats annoncé, aperçu avant d'enregistrer. Les variantes de style (contour,
   arrondi, pointu) sont écartées des résultats pour ne pas montrer quatre fois la même icône.

## Pourquoi

- **Intégré plutôt que l'API Iconify** : pas de dépendance réseau, pas d'adresse IP des membres
  envoyée à un tiers (RGPD), pas de changement de la Content-Security-Policy ; une future
  application mobile pourra réutiliser les mêmes identifiants.
- **Dessin calculé par le serveur** : le navigateur ne télécharge jamais le jeu complet.
- **Le contenu SVG inséré vient du paquet**, jamais d'une saisie : l'identifiant enregistré est
  validé et cherché dans le jeu avant tout rendu.

## Conséquences

- Deux dépendances de plus, de données surtout ; à mettre à jour comme les autres.
- La recherche se fait avec les mots anglais du jeu (aide affichée sous le champ).
