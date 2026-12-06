# 0064. Date de remise des chèques : dernière distribution du mois de commande

- Statut : accepté
- Date : 2026-12-06

## Contexte

Les commandes d'un mois se passent le mois d'avant : celles de janvier, par défaut, du 15 au
25 décembre. Jusqu'ici, l'application annonçait la remise des chèques à la **première
distribution ouverte du mois commandé** (ADR 0026, point 3 de l'ADR 0029, encadré de l'email
de l'ADR 0053) : pour la commande de janvier, le premier jeudi de janvier.

Or la règle tranchée le 2026-11-28 (fiches #34 et #49, cahier des charges) est autre : les
chèques se remettent **la dernière semaine du mois où se passe la commande**, une fois le
montant et l'ordre de chaque chèque connus, c'est-à-dire après la clôture. Le code n'avait pas
suivi (fiche #211). La même requête était recopiée à quatre endroits.

## Décision

1. **Règle** (`chequeHandOverDay`, `src/domain/cheque-hand-over.ts`) : la dernière
   distribution **ouverte** du mois qui précède le mois commandé, datée **au plus tôt du jour de
   clôture** des commandes. Commande de janvier, clôture le 25 décembre : le dernier jeudi
   ouvert de décembre (le 31 en 2026).
2. **Repli** (validé le 2026-12-06) : si aucune distribution ne convient (la dernière de
   décembre est fermée pour les fêtes, ou la clôture tombe après), la première distribution
   ouverte après la clôture. À défaut, « Date de remise pas encore connue ».
3. **Jour de clôture** (`closingDay`) : le dernier jour où l'on peut commander, heure de
   Paris. Si l'admin a clôturé plus tôt à la main, c'est le jour de cette clôture (les montants
   sont connus plus tôt). Une distribution le jour même de la clôture compte.
4. **Une seule lecture** (`chequeHandOverOn`, `src/server/cheque-hand-over.ts`) appelle la
   règle ; l'accueil et la liste des chèques de la famille, l'email de récapitulatif à la clôture
   et la « Remise prévue » des paiements producteur l'utilisent tous : la même date partout.
5. **Date inconnue dite partout** : l'accueil, la liste des chèques et l'email affichent
   « Date de remise pas encore connue » au lieu de ne rien dire (l'email omettait l'encadré).

Cet ADR remplace la date de remise de l'ADR 0026, le point 3 de l'ADR 0029 (« la première
distribution du mois ») et la mention de la première distribution dans l'ADR 0053 ; le reste
de ces ADR ne change pas.

## Pourquoi

- C'est la règle métier : les familles apportent leurs chèques avant le début du mois commandé,
  et le référent peut les pointer puis les remettre au producteur dès la première livraison.
- « Au plus tôt le jour de clôture » : avant, les montants et les ordres ne sont pas connus ;
  une distribution du 24 décembre ne convient pas à une commande qui ferme le 25.
- Une fonction pure, testée seule, plutôt que quatre requêtes : la règle se lit en un endroit
  et ne peut plus diverger d'un écran à l'autre.
- Les jours se comparent en chaînes « AAAA-MM-JJ » à l'heure de Paris : ni le fuseau du
  serveur ni l'heure d'été ne décalent la date (le 25 décembre à 23 h 30 à Paris reste le 25).
- Repli sur la distribution suivante plutôt que sur une distribution antérieure à la clôture :
  mieux vaut un chèque remis une semaine plus tard qu'un chèque dont on ne connaît pas encore le
  montant.

## Conséquences

- La date affichée peut tomber le mois d'avant le mois commandé (« jeudi 31 décembre » pour
  janvier) : c'est voulu.
- Si l'admin modifie le calendrier (distribution fermée, déplacée) après la clôture, la date
  annoncée à l'écran suit ; l'email déjà envoyé, lui, ne change pas.
- Le jeu de données de démonstration n'est pas touché : il ne stocke pas cette date, elle se
  calcule à la lecture.
