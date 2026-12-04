# 0058. Archiver un producteur

- Statut : accepté
- Date : 2026-12-04

## Contexte

Fiche #189. Un producteur qui ne livre plus l'AMAP ne pouvait qu'être rendu « inactif » : il
restait dans la liste des producteurs. La colonne `amap_producer.archived_at` existait, lue
partout, sans écran pour la régler. La fiche laissait trois questions à trancher : les
garde-fous, le sort des référents, l'annulation.

## Décision

1. **On archive le lien producteur–AMAP** (`amap_producer.archived_at`), jamais la fiche
   `producer` commune aux autres AMAP. Réservé aux admins (`archiveProducer`, inscrit au
   journal). Les lectures qui ne regardaient que « actif » (composition des emails groupés)
   ignorent aussi un producteur archivé.
2. **Garde-fous : refus**, pas simple avertissement, tant qu'il reste
   - des **commandes à distribuer** (lignes de quantité positive sur une distribution ouverte
     d'aujourd'hui ou plus tard) ;
   - des **chèques pas encore remis** au producteur (attendus ou reçus, non archivés).
     L'écran dit combien il en reste. Un catalogue publié sans commande ne bloque pas.
3. **Référents retirés** : leurs affectations sont supprimées et, comme depuis la fiche #138,
   ceux qui ne suivaient que ce producteur perdent le rôle référent.
4. **Rétablir** : « Annuler » dans le message, ou plus tard « Rétablir » dans la liste
   **« Producteurs archivés »** (`?archives=1` sous la liste, comme pour les foyers).
   `restoreProducer` remet `archived_at` à vide
   et rend référents et rôles, **d'après l'entrée du journal** de l'archivage (avant :
   référents ; après : rôles retirés). Un rôle retiré entre-temps par un admin n'est pas rendu.

## Pourquoi

- **Refuser plutôt que prévenir** : une fois archivé, plus aucun écran ne montre ses commandes
  à préparer ni ses chèques à pointer. Prévenir laisserait des familles sans livraison ou de
  l'argent sans suivi ; attendre la dernière distribution et la remise des chèques ne coûte rien.
- **Le journal comme mémoire de l'annulation** : le navigateur n'a pas à renvoyer la liste des
  référents (on ne fait pas confiance à ce qu'il envoie pour rendre un rôle), et rien n'est à
  ajouter au schéma : pas de migration.
- **Référents retirés plutôt que gardés** : un référent sans producteur visible garderait des
  droits sans objet ; la règle de la fiche #138 (référent tant qu'on suit un producteur) reste
  vraie partout.

## Conséquences

- Rétablir un producteur archivé depuis longtemps rend les référents d'alors qui ont encore le
  rôle ; les autres sont à réaffecter depuis sa fiche.
- L'historique des foyers (commandes, chèques, avoirs) lit le producteur par sa fiche commune :
  il continue de s'y afficher.
- Un chèque resté « attendu » par oubli bloque l'archivage : il faut d'abord le pointer.
