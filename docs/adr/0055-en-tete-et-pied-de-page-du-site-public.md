# 0055. En-tête et pied de page du site public

- Statut : accepté
- Date : 2026-12-02

## Contexte

La maquette de l'accueil (fiche #174, ADR 0054) prévoit aussi un en-tête et un pied de page
plus affirmés, communs à toutes les pages du site public : grand logo, menu sur la même ligne,
bouton « Connexion », pied de page en couleur avec les réseaux sociaux de l'AMAP.

## Décision

1. **En-tête** : le logo (son texte alternatif est le nom de l'AMAP, qui nomme le lien vers
   l'accueil ; sans logo, le nom en texte), le menu du site sur la même ligne, la page courante
   soulignée en couleur primaire, et un bouton « Connexion » vers `/connexion` (une personne
   déjà connectée y est renvoyée vers son espace, fiche #128).
2. **Téléphone** : le menu se replie derrière un bouton « Menu » (`aria-expanded`,
   `aria-controls`). C'est le même menu, masqué ou affiché par CSS : il n'y a jamais deux menus
   dans la page. Il se referme de lui-même quand on change de page.
3. **Pied de page** : icônes des réseaux sociaux, liens du site (accueil, pages du menu, demande
   d'adhésion, mentions légales, espace des membres), nom de l'AMAP. Fond : la couleur primaire
   de l'AMAP assombrie (éclaircie en mode sombre), pour rester dans son thème.
4. **Réseaux sociaux** : Facebook, Instagram et YouTube, une adresse facultative chacun, dans
   « Réglages » (colonne JSON `amap.social_links`, lue sans compte comme le logo). Enregistrés
   avec les autres réglages, donc journalisés (`update_settings`). Règle dans
   `src/domain/social-links.ts` : `https://`, domaine du réseau (sous-domaines compris), sans
   identifiant ni port. À l'affichage, une adresse qui ne passe plus la règle est ignorée.

## Pourquoi

- **Contrôler le domaine** : l'icône Facebook doit mener à Facebook. Une faute de frappe ou un
  lien vers un site qui imite le réseau tromperait les visiteurs.
- **Trois réseaux fixes** plutôt qu'une liste libre : ce sont ceux de la maquette, chacun a son
  icône, et le formulaire reste simple. Un réseau de plus = une ligne dans `SOCIAL_NETWORKS`.
- **Un menu replié par CSS** plutôt qu'un tiroir rendu selon la taille d'écran : la page rendue
  côté serveur est la même partout (pas de saut à l'affichage), et les lecteurs d'écran ne voient
  qu'un menu.

## Conséquences

- Le lien « Mon compte » de l'en-tête public laisse place au bouton « Connexion ».
- Les captures de référence du site public changent.
