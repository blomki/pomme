# 0053. Récapitulatif de commande envoyé à la clôture

- Statut : accepté
- Date : 2026-12-01

## Contexte

L'email récapitulatif (chèques à préparer, avec leur ordre) partait quand la famille cliquait
« Valider ma commande » (ADR 0018, point 2). Or la commande reste modifiable jusqu'à la
clôture, et les avoirs ne sont déduits qu'à la clôture (ADR 0025) : le récapitulatif pouvait
être faux. Sa mise en page était aussi terne, la hiérarchie peu claire (fiche #166).

## Décision

1. **Envoi à la clôture.** La tâche horaire (`pnpm jobs:hourly`, ADR 0015), après les
   ouvertures et clôtures automatiques, envoie le récapitulatif de chaque période clôturée
   depuis moins de 7 jours (`runOrderRecaps`, `src/server/order-recaps.ts`). Une clôture
   faite à la main par l'admin (« Clôturer maintenant ») est prise au passage suivant, dans
   l'heure.
2. **Destinataires** : chaque membre actif des foyers qui ont au moins un chèque pour la
   période (donc une commande non vide), comme les rappels avant clôture. Les anciens membres
   et les foyers archivés ne reçoivent rien.
3. **Une seule fois** par personne et par période : clé de dédoublonnage du journal des emails
   (`order_recap:<personne>:<période>`). Relancer la tâche ne renvoie rien. Une réouverture
   suivie d'une nouvelle clôture ne renvoie pas d'email : la famille retrouve ses chèques à
   jour dans « Chèques ».
4. **Montants** : ceux des chèques calculés à la clôture (`cheque.expected_cents`, avoirs
   déduits), producteur par producteur. Un producteur sans commande n'apparaît pas.
5. **Mise en page** (`orderRecapEmail`, extensions de `renderEmail`) : pastille verte
   « ✓ Commande enregistrée », salutation, phrase, tableau « Chèques à préparer (1 par
   producteur) » (« Ordre : … » aux couleurs de l'AMAP, producteur dessous s'il diffère,
   montant), ligne Total teintée, encadré « Chèques à déposer à l'AMAP lors de la distribution
   du … » (distribution où se remettent les chèques : la dernière du mois de commande,
   après la clôture, ADR 0064), bouton « Voir ma commande » vers la liste des chèques. Tableaux et styles en ligne,
   largeur 560 px, version texte équivalente.
6. **« Valider ma commande »** n'envoie plus rien : il vérifie que la commande n'est pas vide,
   et l'écran annonce le récapitulatif à la clôture.

## Pourquoi

- À la clôture, les montants sont définitifs (avoirs déduits, prix figés) : le récapitulatif
  est juste, et c'est le moment où la famille prépare ses chèques.
- Tous les membres du foyer plutôt que la seule personne qui a saisi : on ne garde pas qui a
  saisi chaque quantité, et n'importe quel membre peut remettre les chèques. Point à confirmer
  à l'usage (fiche #166).
- La tâche horaire plutôt qu'un envoi dans la transaction de clôture : l'envoi d'emails ne
  doit pas allonger ni faire échouer la clôture, et la tâche rattrape une panne (7 jours).
- Vert fixe pour la pastille : les messageries n'ont pas de rôle « succès » ; contraste vérifié.

## Conséquences

- Le jour de dépôt suit le calendrier des distributions (pas de texte en dur) ; sans
  distribution qui convient, l'encadré dit que la date n'est pas encore connue (ADR 0064).
- Le modèle `order_confirmation` reste connu du journal (anciens envois) ; les nouveaux envois
  sont `order_recap`.
