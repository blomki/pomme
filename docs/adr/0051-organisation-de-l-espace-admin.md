# 0051. Une page par thème dans l'espace administrateur

- Statut : accepté
- Date : 2026-11-30

## Contexte

L'espace administrateur a grandi fiche après fiche. Plusieurs écrans mélangeaient des thèmes :

- « Réglages » réunissait l'identité de l'AMAP, son apparence, et quatre « paramètres » dont trois
  concernent d'autres sujets (bénévoles et seuil « expérimenté » : permanences ; alerte de fin
  d'adhésion : foyers ; rappel avant la clôture : commandes), plus un rappel de la distribution
  habituelle, en double avec le planning.
- La période de commande (dates, relance, clôture, réouverture) ne se gérait que depuis le
  tableau de bord.
- « Planning des permanences » montrait surtout les distributions ; « Signalements » contenait
  aussi les avoirs ; « Pages » ne disait pas qu'il s'agit du site public.

Le but : des pages courtes, qui ne traitent que de leur thème (fiches #142, #143, #144).

## Décision

1. **Une page = un thème.** Le menu reste une liste simple, dans l'ordre d'usage : Tableau de
   bord, Commandes, Distributions, Permanences, Signalements et avoirs, Chèques, Foyers et
   adhésions, Producteurs et référents, Emails, Pages du site, Réglages.
2. **Un paramètre se règle là où il agit**, dans un encart « Réglages de … » (`ParametersCard`) :
   le rappel avant la clôture sur la page Commandes, l'alerte de fin d'adhésion sous la liste des
   foyers, les bénévoles par distribution et le seuil « expérimenté » sur la page Permanences.
3. **Une action dédiée** (`saveAmapParametersAction`) n'enregistre que les paramètres envoyés et
   garde les autres ; clé inconnue ou valeur hors bornes refusées ; journalisée
   (`update_parameters`).
4. **Réglages = identité et apparence** : nom, adresse (en lecture), email de contact, logo,
   images des bandeaux, couleurs et police ; et le lien vers la reprise des données AmapJ.
5. **Nouvelle page Commandes** (`/<amap>/admin/commandes`) : le bandeau de la commande du mois et
   ses actions. Le tableau de bord n'en garde qu'un résumé compact (mois, dates, avancement), à
   droite de la card « Adhésions », avec un seul bouton « Gestion des commandes » vers cette page
   (#172) : fixer ou modifier les dates, relancer, clôturer et rouvrir se font ici seulement.
6. **Distributions et Permanences séparées** (fiche #143). `/<amap>/admin/distributions` : le
   calendrier du mois, la distribution habituelle, la feuille d'émargement ; les bénévoles y
   restent affichés en lecture, avec un lien vers les permanences. `/<amap>/admin/permanences` :
   le bandeau du prochain trimestre, l'accès à l'éditeur (`/permanences/editeur`) et aux
   réponses (`/permanences/disponibilites`), les réglages des permanences.
7. **Anciennes adresses redirigées** (`redirects` de `next.config.ts`, redirection permanente) :
   `/admin/planning` → `/admin/distributions`, `/admin/planning/permanences` →
   `/admin/permanences/editeur`, `/admin/planning/disponibilites` →
   `/admin/permanences/disponibilites`. La requête (`?mois=…`, `?trimestre=…`) suit.
8. **Fiche d'un foyer en onglets** (fiche #144) : en-tête commun (retour, nom, archiver ou
   restaurer), puis des onglets-liens, chacun avec son adresse : Membres (par défaut), Adhésion
   (`?onglet=adhesion`), Commande du mois (`?onglet=commande`), Données personnelles
   (`?onglet=donnees`). Un foyer archivé n'a pas d'onglet « Commande du mois » ; un foyer
   anonymisé ne garde que « Membres » (règle `householdTabs`, `src/domain/household-tabs.ts`). La
   page ne lit que les données de l'onglet affiché.

## Pourquoi

- **Trouver un réglage là où on en a besoin** : l'admin qui relance les foyers voit, sur la même
  page, combien de jours avant la clôture part le rappel automatique.
- **Menu à plat plutôt qu'en groupes** : dix entrées restent lisibles ; des intertitres
  ajouteraient un niveau de lecture sans gain réel (choix de l'équipe).
- **Une action par lot de paramètres plutôt que le formulaire complet** : chaque encart n'envoie
  que ses champs, sans risquer d'écraser un paramètre réglé ailleurs entre-temps.
- **Retour après deuxième vérification fixé par le serveur** (l'accueil admin, ou la page du
  thème de l'action, comme `/<amap>/admin/commandes` pour les commandes) : une adresse de retour
  fournie par le navigateur ne doit pas décider d'une redirection.

## Conséquences

- Un nouveau paramètre doit trouver sa page de thème, et s'ajouter à l'encart de cette page.
- Les redirections sont à garder tant que des liens anciens peuvent circuler (emails envoyés,
  favoris) ; rien ne coûte à les laisser.
- **Onglets-liens plutôt qu'onglets dans la page** : chaque onglet a son adresse, se garde en
  favori, et « Retour » depuis la correction d'une commande ramène au bon onglet ; la page ne
  charge que ce qu'elle affiche.
