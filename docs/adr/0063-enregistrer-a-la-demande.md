# 0063. Enregistrer à la demande, bouton Enregistrer inactif sans modification

- Statut : accepté
- Date : 2026-12-05

## Contexte

Les écrans de Pomme enregistraient de deux façons (fiche #195) :

- **à la demande**, par un bouton « Enregistrer » (fiche producteur, référents, réglages,
  catalogue du mois, planning…), mais ce bouton restait actif même quand rien n'avait changé ;
  seul l'éditeur du planning des permanences suivait les modifications ;
- **immédiatement**, à chaque changement : quantités de la commande d'une famille, interrupteur
  « Dans le menu » des pages du site, pointage des chèques, tâches du tableau de bord.

Avec deux modes, on ne sait pas toujours si une modification est déjà enregistrée, ni s'il reste
quelque chose à enregistrer.

## Décision

1. **Un formulaire de champs s'enregistre à la demande**, par un bouton « Enregistrer ».
2. **Le bouton « Enregistrer » est inactif tant que rien n'a changé**, et le redevient après un
   enregistrement réussi.
3. Deux pièces partagées dans `src/ui/forms/` :
   - `useUnsavedChanges(valeurs, { unsaved })` : `dirty` est vrai quand les valeurs affichées
     diffèrent de celles du dernier enregistrement ; `markSaved(valeursEnvoyées)` après un
     enregistrement réussi. La comparaison porte sur les **valeurs** (empreinte
     `formSnapshot`, indifférente à l'ordre des clés et des ensembles) : revenir à la valeur
     d'origine rend le bouton de nouveau inactif.
   - `SaveButton` : le bouton « Enregistrer » de la convention (voir « Accessibilité »).
4. **Formulaire de création ou simple proposition** (`unsaved: true`) : quand les valeurs
   affichées ne sont qu'une proposition jamais enregistrée (nouvelle adhésion aux dates
   proposées, période de commande ou de réponse pas encore fixée, catalogue jamais enregistré
   pour le mois, nouvelle page, distribution habituelle jamais réglée, première réponse de
   disponibilités), le bouton est actif d'emblée : il y a bien quelque chose à enregistrer.

### Accessibilité : `aria-disabled` plutôt que `disabled`

Un bouton `disabled` sort de l'ordre de tabulation : la personne au clavier ou au lecteur
d'écran ne le trouve plus, ne sait pas pourquoi il manque, et le focus se perd quand le bouton
se désactive juste après un clic (pendant l'envoi). `SaveButton` garde donc un vrai bouton
focalisable :

- `aria-disabled="true"` et l'apparence d'un bouton désactivé (classe `Mui-disabled` du thème) ;
- les clics, Entrée et Espace sont ignorés (le clic est annulé, ce qui annule aussi l'envoi du
  formulaire quand on appuie sur Entrée dans un champ) ;
- sans modification, il est décrit (`aria-describedby`) par « Aucune modification à
  enregistrer. », texte de `fr.json` (`Common.nothingToSave`) lu par les lecteurs d'écran ;
- il est aussi inactif pendant l'envoi (`pending`) et quand le formulaire ne peut pas partir
  (`blocked`, par exemple un téléphone invalide), sans ce message.

Playwright considère `aria-disabled` comme désactivé (`toBeDisabled`), ce qui permet de tester
la règle de bout en bout.

## Exceptions : ce qui reste immédiat

Ce sont des **actions ponctuelles**, pas des champs de formulaire : un bouton ou un interrupteur
qui fait une chose et la confirme aussitôt (snackbar, avec « Annuler » quand c'est possible).

- **Commande des familles** (`ProducerOrder`) : chaque quantité reste enregistrée dès qu'elle
  change. Un bouton « Enregistrer » s'y ajoute pour rassurer la famille : actif tant qu'un envoi
  est en cours, il attend la fin des envois et confirme « Commande enregistrée. » ; inactif
  quand tout est enregistré. Même chose pour la correction d'une commande par un référent ou un
  admin (même écran).
- **« Dans le menu »** de la liste des pages du site (`PagesList`) : interrupteur d'action.
- **Pointage des chèques** (`ChequePointagePage`) : chèque reçu, écart réglé.
- **Tâches du tableau de bord** (`DashboardTasks`) : marquer fait, rétablir.
- Archiver, retirer, rouvrir, relancer, publier, dépublier, « Rien ce mois-ci », « Même quantité
  chaque semaine », supprimer une photo, « Annuler » d'une snackbar, et les fenêtres de
  confirmation (« Clôturer », « Rouvrir »…).
- Formulaires de création ou d'envoi qui ne modifient pas une donnée existante (« Ajouter un
  producteur », « Inviter », « Envoyer », import…) : leur bouton n'est pas « Enregistrer » et
  reste actif dès que la saisie est valable.
- Page de démonstration du thème (`ThemeDemo`) : vitrine des composants, rien n'y est
  enregistré.

## Pourquoi

- Un seul mode pour les formulaires : on modifie, on enregistre ; le bouton dit lui-même s'il
  reste quelque chose à enregistrer.
- Comparer des valeurs plutôt que compter les frappes : taper puis effacer ne laisse pas croire à
  une modification.
- Options écartées :
  - **`disabled` natif** : plus simple, mais le bouton disparaît du clavier et des lecteurs
    d'écran, et le focus se perd après un clic (déjà évité à la main sur plusieurs écrans).
  - **Tout passer en enregistrement immédiat** : impossible pour les formulaires dont les champs
    se valident ensemble (dates d'ouverture et de clôture, réglages), et chaque frappe deviendrait
    une requête.
  - **Une bibliothèque de formulaires** (react-hook-form…) : trop lourde pour ce besoin ; le
    hook tient en quelques lignes.

## Conséquences

- La fenêtre « Rôles de … » de la fiche foyer (`HouseholdMembers`), réécrite en parallèle par
  la fiche #197, a rejoint la convention ensuite (fiche #207) : `useUnsavedChanges` et
  `SaveButton`, les producteurs suivis comparés comme un ensemble (leur ordre ne compte pas).

- Un nouvel écran qui modifie des données utilise `useUnsavedChanges` et `SaveButton`, et
  appelle `markSaved` après un enregistrement réussi.
- Les tests de bout en bout doivent modifier un champ avant de cliquer « Enregistrer » :
  Playwright attend qu'un bouton `aria-disabled` devienne actif avant de cliquer.
- **Avertissement en quittant la page** avec des modifications non enregistrées : pas mis en
  place. `beforeunload` ne couvre que le rechargement et la fermeture de l'onglet ; avec l'App
  Router de Next.js, la navigation par les liens de l'application ne passe pas par lui et Next ne
  propose pas (encore) de moyen fiable de l'intercepter. Un avertissement qui ne marche qu'une
  fois sur deux donnerait une fausse assurance. Suite possible : brancher `beforeunload` et
  l'interception des liens dans `useUnsavedChanges` le jour où Next.js l'offre simplement.
