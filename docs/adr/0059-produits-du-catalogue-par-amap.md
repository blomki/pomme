# 0059. Produits du catalogue par AMAP : tous affichés, retrait durable, archivage

- Statut : accepté
- Date : 2026-12-04

## Contexte

Fiche #190. L'éditeur du catalogue du mois n'affichait que les lignes de ce catalogue (et, pour
un nouveau mois, celles du dernier catalogue) : un produit importé ou jamais mis au catalogue
n'apparaissait nulle part. « Retirer » ne valait que pour un catalogue, et `product.archived_at`
est commun à toutes les AMAP du producteur. Le prix vit dans `catalog_item` (un mois, une AMAP),
pas dans la fiche produit commune : le prix du fichier d'import n'avait nulle part où aller.

## Décision

1. **Table `amap_product`** (une ligne au plus par AMAP et produit, `amap_id` et RLS) : le
   **prix de départ** du produit dans l'AMAP (dernier prix enregistré, ou celui de l'import),
   **retiré à partir de** un mois (`removed_from`, premier jour du mois), **archivé**
   (`archived_at`). Lecture : l'AMAP courante ; écriture : qui édite le catalogue de ce
   producteur (référent, producteur), et l'admin pour l'import.
2. **Tous les produits du producteur** sont affichés dans l'éditeur d'un mois modifiable. État
   d'une ligne (`productMonthState`) : archivé dans l'AMAP ; sinon ce que dit le catalogue
   enregistré de ce mois ; sinon retiré si `removed_from` est ce mois ou avant. Prix
   (`startingPrice`) : celui du mois, sinon le prix de départ.
3. **Produit sans prix** : affiché, mais sans ligne `catalog_item` (le prix y est obligatoire) ;
   les familles ne le voient pas, il ne bloque pas la publication et ne peut pas avoir de
   semaine cochée. Un produit déjà au catalogue du mois garde un prix.
4. **Retrait, archivage, remise en ligne et prix valent pour le mois enregistré et les
   suivants** : `amap_product` est mis à jour et les catalogues déjà enregistrés des mois
   suivants suivent (retiré : plus de semaine ; remis en ligne : sans semaine). Les mois passés
   et les commandes déjà passées ne changent pas (chaque ligne de commande garde son prix).
5. **Édition par une modale** (crayon de la ligne) : nom avec conditionnement et prix. Les
   semaines se cochent toujours dans la liste. Tout est enregistré avec le brouillon.
6. **Archivage** depuis « Produits retirés » ; « Produits archivés » est une liste repliée d'où
   l'on remet un produit en ligne.
7. **Reprise** : une migration écrite à la main (0055) crée `amap_product` pour les produits
   déjà mis au catalogue (dernier prix, retrait de leur dernier catalogue). À défaut de ligne
   (données insérées sans l'application), la lecture fait la même déduction.
8. **Import** : la colonne « Prix unitaire » devient le prix de départ ; un prix déjà connu de
   l'AMAP n'est jamais remplacé.

## Pourquoi

- **Une table plutôt que des colonnes** sur `product` (commune à toutes les AMAP, décision 3
  de la fiche) ou sur `catalog_item` (un seul mois) : c'est le seul endroit propre au couple
  AMAP–produit, et la RLS par `amap_id` l'isole comme le reste.
- **Pas de `catalog_item` sans prix** : le prix y reste obligatoire, donc les écrans des
  familles et des commandes n'ont rien à changer : ce qu'ils lisent a toujours un prix.
- **Le catalogue enregistré du mois fait foi** : un mois déjà préparé garde ce qu'on y a fait,
  et l'historique ne bouge pas ; `amap_product` décide pour les mois pas encore enregistrés.
- **Modale enregistrée avec le brouillon** plutôt qu'enregistrement immédiat : une seule façon
  d'enregistrer, et « les mois suivants suivent » se calcule au même endroit.

## Conséquences

- Les produits importés pour un producteur apparaissent aussi, sans prix, dans les autres
  AMAP qu'il livre (la fiche produit est commune) : chaque AMAP choisit son prix.
- La photo du produit n'est pas encore dans la modale : aucun envoi de photo de produit n'existe
  (usage `product_photo` prévu) ; à faire dans une fiche à part.
- Un retrait fait en avance dans un mois futur ne touche pas le mois en cours.
