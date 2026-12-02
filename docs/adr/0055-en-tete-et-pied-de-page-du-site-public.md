# 0055. En-tête et pied de page du site public

- Statut : accepté
- Date : 2026-12-02

## Contexte

L'en-tête du site public d'une AMAP montrait un petit logo, le nom et une icône de compte, avec
le menu sur une seconde ligne ; le pied de page était une ligne de liens. La maquette de l'accueil
prévoit un en-tête et un pied de page plus affirmés, communs à toutes les pages du site, et des
icônes de réseaux sociaux (fiche #175, suite de l'ADR 0054).

## Décision

1. **En-tête** (`PublicSiteShell`) : logo en grand, dont le texte alternatif est le nom de
   l'AMAP (sans logo, le nom s'affiche) ; menu du site sur la même ligne ; page courante
   soulignée, avec `aria-current="page"` ; bouton « Connexion », ou « Mon espace » (vers
   `/compte`) pour une personne connectée. La mise en page lit la session
   (`getCurrentSession`) pour choisir.
2. **Sur téléphone**, menu et bouton de connexion passent dans un tiroir (`Drawer`, à droite),
   ouvert par un bouton « Menu » (`aria-expanded`), fermé par « Fermer le menu », Échap ou le
   choix d'une page.
3. **Pied de page** sur `primary` / `onPrimary` : icônes des réseaux sociaux, puis Accueil, les
   pages du menu, Nous rejoindre (sauf si une page du menu porte déjà ce nom), Mentions légales,
   Espace des membres.
4. **Réseaux sociaux** : colonne `amap.social_links` (JSON, publique comme le nom et le logo),
   réglée dans « Réglages » par un admin (`saveSocialLinks`, journalisé `update_social_links`).
   Trois adresses facultatives, Facebook, Instagram, YouTube, chacune contrôlée par
   `src/domain/social-links.ts` : `https://`, sans identifiants, sur le domaine du réseau ou un de
   ses sous-domaines. Une adresse vide n'affiche pas d'icône ; une adresse enregistrée qui ne passe
   plus le contrôle n'est pas affichée non plus.

## Pourquoi

- **Contrôler le domaine** : le lien part du site de l'AMAP sous une icône Facebook ; il doit mener
  à Facebook, pas vers un site piégé ou une faute de frappe.
- **Un tiroir plutôt qu'un menu qui passe à la ligne** : sur téléphone, cinq ou six pages ne
  tiennent pas en largeur, et un menu sur trois lignes repousse le contenu.
- **« Mon espace » plutôt qu'un menu de compte** : le site public n'a pas à connaître les rôles de
  la personne ; `/compte` liste déjà ses espaces.
- **Une colonne JSON** : trois adresses facultatives, toujours lues ensemble avec l'AMAP.

## Conséquences

- Un nouveau réseau demande son domaine dans `SOCIAL_DOMAINS`, son icône et son libellé.
- Le site public lit la session à chaque page (il était déjà rendu à la demande).
