# 0061. Dispense de permanences

- Statut : accepté
- Date : 2026-12-04

## Contexte

Fiche #194. Les bénévoles des permanences étaient tous les membres des foyers actifs
(`dutyPeople`) : planning (génération et choix à la main), emails d'ouverture et de relance des
disponibilités, tableau des réponses. Or certaines personnes ne doivent pas faire de
distribution, à commencer par les référents.

## Décision

1. **Case « Dispensé(e) de permanences » par personne** : colonne `household_member.duty_exempt`
   (la dispense vaut pour une AMAP ; la ligne a déjà `amap_id` et sa RLS). Pas de rôle
   « distributeur ».
2. **Cochée d'office pour les référents et les admins** : à l'attribution du rôle
   (`exemptOnRoleGrant` : seulement quand la personne reçoit un premier rôle d'admin ou de
   référent), quand une personne qui a déjà ce rôle entre dans un foyer, et par une reprise
   pour les référents et admins existants (migration écrite à la main, comme le seed). Pas pour
   les autres membres de leur foyer.
3. **Réglable par l'admin**, dans la fenêtre « Rôles » du membre (fiche du foyer), y compris
   pour un référent ou un admin. Changement inscrit au journal.
4. **Exclue** : `dutyPeople` ne renvoie plus les personnes dispensées (génération du planning,
   choix à la main, emails d'indisponibilités et relances, réponses). Avec `withExempt`, elles
   reviennent, marquées, là où il faut encore les nommer ou les prévenir : leurs permanences déjà
   prévues (éditeur du planning, envoi du planning).
5. **Permanences déjà affectées** à une personne qui devient dispensée : elles restent au
   planning, et l'admin a une tâche « À suivre » (`duty_exempt_with_duties`, ADR 0030), une par
   personne ; levée de la dispense : tâche retirée.

## Pourquoi

- **Une case plutôt qu'un rôle** : la dispense couvre aussi des raisons hors rôle (santé, âge…),
  et un rôle « distributeur » obligerait à le donner à presque tout le monde.
- **D'office au premier rôle seulement** : un admin qui a décoché la dispense d'un référent ne
  la voit pas recochée quand ce référent suit un producteur de plus.
- **Pas de retrait automatique des permanences** : le planning est peut-être déjà envoyé et
  connu des familles ; c'est à l'admin de choisir un remplaçant.

## Conséquences

- La fiche #197 (producteurs d'un référent par puces) garde la même règle : la case reste dans
  la fenêtre « Rôles ».
- Les compteurs d'expérience et les permanences passées ne changent pas.
