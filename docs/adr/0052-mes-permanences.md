# 0052. « Mes permanences » pour l'amapien

- Statut : accepté
- Date : 2026-11-30

## Contexte

Un amapien ne voyait nulle part les permanences qui lui étaient attribuées : seulement « Mes
disponibilités », pendant la période de réponse (ADR 0042). Une fois le planning envoyé (ADR
0043), il n'avait que l'email. Pour s'organiser ou échanger une date, il lui faut aussi savoir
avec qui il est de permanence, et pouvoir le joindre (fiche #146).

Or la Row Level Security ne laisse un amapien lire que les comptes de son propre foyer : il ne
peut pas lire le nom ni le téléphone des autres bénévoles.

## Décision

1. **Page « Mes permanences »** (`/<amap>/famille/permanences`) : mes distributions de bénévole à
   venir, sur le trimestre en cours et le prochain, regroupées par trimestre ; pour chacune, la
   date, les horaires, le lieu, et les autres bénévoles avec « Appeler » et « Écrire sur Signal »
   (ADR 0040, boutons partagés `ContactButtons`). Pendant la période de réponse, un encart mène à
   « Mes disponibilités ».
2. **Carte « Ma prochaine permanence »** sur l'accueil, dès qu'un planning est envoyé : la date,
   les horaires, les autres bénévoles, et le lien vers la page. Pas d'entrée dans la barre du bas,
   qui garde quatre entrées.
3. **Plannings envoyés seulement** : jamais le brouillon de l'admin. Une distribution fermée ou
   passée n'apparaît plus.
4. **Fonction de base `my_duty_mates()`** (migration 0049, SECURITY DEFINER, sur le modèle des
   fonctions du foyer, ADR 0045) : elle renvoie seulement les autres bénévoles des distributions
   de l'AMAP courante où la personne connectée a elle-même une case, d'un planning envoyé :
   prénom, nom, téléphone, place. Mes propres cases sont lues normalement, sous la RLS.

## Pourquoi

- **Montrer les autres bénévoles** : c'est ce qui permet de s'organiser ou d'échanger une date
  sans passer par l'admin. Ces informations (noms et téléphones des bénévoles) sont déjà
  imprimées sur la feuille d'émargement affichée à la distribution.
- **Une fonction plutôt qu'élargir la RLS de `user`** : ouvrir la lecture des comptes de toute
  l'AMAP montrerait les téléphones de tous les amapiens à chacun. La fonction ne donne que le
  strict nécessaire, et ses conditions sont vérifiées au même endroit que les données.
- **Pas d'entrée dans la barre du bas** : quatre entrées restent lisibles sur un téléphone ; la
  permanence revient une fois par trimestre environ, la carte de l'accueil suffit.

## Conséquences

- La fonction suit le schéma : si `duty_slot` ou `user` change, la migration de la fonction est à
  revoir (ce que Drizzle ne fait pas seul, voir ADR 0009).
- Un numéro mal saisi (pas au format international) ne donne aucun bouton : « Pas de numéro
  renseigné ».
