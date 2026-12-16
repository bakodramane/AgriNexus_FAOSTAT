# Guide d’utilisation d’AgriNexus

[English](GUIDE.md) · **Français**

> AgriNexus est un projet indépendant et open source de Dramane Bako. Ce n’est pas un produit officiel de l’Organisation des Nations Unies pour l’alimentation et l’agriculture (FAO) ni des Nations Unies, et il n’est pas approuvé par elles.

Ce guide a été vérifié avec l’édition candidate locale `2026-12-agri-fs-climate-18`. AgriNexus n’est pas encore en ligne : pour le suivre, il faut une version construite en local (voir [le README](../../README.fr.md#pour-les-développeurs)).

**Sommaire :** [Trouver un indicateur](#trouver-un-indicateur) · [Lire une carte](#lire-une-carte-et-sa-légende) · [Comparer des zones](#comparer-des-zones) · [Suivre une culture](#suivre-une-culture-de-la-production-au-commerce) · [Catalogue](#utiliser-le-catalogue-des-données) · [Exporter et citer](#exporter-avec-les-citations) · [Langue, thème, débit](#changer-de-langue-de-thème-et-économiser-les-données) · [Partager](#partager-une-vue) · [Limites](#limites)

## Trouver un indicateur

1. Saisissez votre recherche dans le champ sous la navigation, par exemple « production de blé ».
2. Choisissez un résultat. Un indicateur s’ouvre dans le Catalogue des données ; un pays ouvre son profil.
3. Sur la page de l’indicateur, choisissez **Ouvrir dans Agriculture** (ou dans le module proposé).

Vous pouvez aussi ouvrir un module, puis choisir un **Thème** et un **Indicateur**.

## Lire une carte et sa légende

1. Ouvrez **Agriculture** et choisissez la production de blé.
2. Lisez le titre : il nomme l’indicateur et la période. La ligne de couverture indique combien de zones ont un nombre.
3. La légende, sous la carte, énumère les classes de valeurs de la plus faible à la plus forte, puis « Aucune donnée ». S’il y a lieu, elle mentionne aussi les valeurs déclarées sans nombre et les zones contestées.
4. Une zone hachurée sur la carte n’a pas de nombre à colorer, par exemple une valeur publiée sous la forme `<2,5`. Ce n’est pas un zéro.
5. Les valeurs exactes figurent dans **Valeurs par zone**, sous la carte. Sélectionnez un nom de pays pour voir son évolution.

Les pastilles de classes de la légende sont actuellement hachurées au lieu d’être colorées (voir [Limites](#limites)).

![Carte de la prévalence de la sous-alimentation, en anglais, avec des zones hachurées là où la valeur est publiée sous un seuil](../screenshots/food-security--2026-12-agri-fs-climate-18.png)

Les boutons **Période précédente** et **Période suivante** font défiler le temps, **Évolution entre deux périodes** cartographie un écart, et **Carte simple** convient si la carte interactive est lente.

## Comparer des zones

1. Ouvrez **Comparer** et choisissez un **Indicateur**.
2. Sous **Ajouter une zone**, choisissez un pays puis **Ajouter**. Il en faut au moins deux, cinq au plus.
3. Lisez le graphique et le tableau qui le suit. La courbe s’interrompt là où il n’y a pas de nombre.
4. Pour croiser deux indicateurs, choisissez **Comparer sur deux cartes** ou **Comparer en nuage de points**. Lisez les précautions qui accompagnent le nuage : une association n’est pas une cause.

![Courbes comparant la production de cacao de trois pays, en anglais](../screenshots/compare--2026-12-agri-fs-climate-18.png)

Le **Profil de pays** permet aussi de placer une zone à côté d’une région publiée.

## Suivre une culture, de la production au commerce

1. Ouvrez **Agriculture**, choisissez la production de blé et sélectionnez un pays.
2. Sous « Blé dans les autres modules », choisissez **Commerce : Blé**. Le pays et l’année sont conservés.
3. **Commerce** présente les totaux nationaux d’importation et d’exportation. Changez au besoin le **Flux** et la **Mesure**.
4. Ouvrez ensuite le bilan alimentaire du pays. Son groupe, « Blé et produits », est plus large que le produit échangé.

Les pays partenaires ne sont pas affichés dans cette édition : la page le signale sous **Partenaires commerciaux**.

![Page Commerce, en anglais, avec l’avis indiquant que les données bilatérales sont retenues](../screenshots/trade--2026-12-agri-fs-climate-18.png)

## Utiliser le Catalogue des données

1. Ouvrez **Catalogue des données**.
2. L’onglet **Indicateurs** liste toutes les séries. Cherchez par code ou par nom, ou filtrez par domaine, thème, licence ou couverture.
3. Ouvrez un indicateur pour lire sa définition, son unité, sa couverture, sa licence et sa citation.
4. **Domaines FAOSTAT et feuille de route** montre les domaines absents de l’édition, avec des liens vers la FAO.
5. **Galerie d’exemples** ouvre des exemples rattachés à l’édition.

![Catalogue des données, en anglais, avec ses boutons de section et ses filtres](../screenshots/catalogue--2026-12-agri-fs-climate-18.png)

## Exporter avec les citations

1. Sous **Téléchargements**, prenez **Cette période (CSV)** ou **Toutes les périodes (CSV)**. Chaque ligne porte l’édition source, le statut et les drapeaux, mais pas le texte de la citation.
2. Prenez aussi **Sources et licences (JSON)** : ce fichier contient la citation, la licence et l’avertissement. Conservez-le avec le CSV.
3. **Exporter la carte** et **Exporter le graphique** enregistrent une image SVG ou PNG dont la légende mentionne la source, l’édition, la licence et l’avertissement, mais pas la citation complète.
4. Dans un **Profil de pays**, **Profil complet (CSV)** donne la citation sur chaque ligne, et **Imprimer la fiche pays** liste les sources.
5. **Reproduire cette vue** affiche les codes des séries, les citations, les téléchargements et une commande de recette.

Pour citer, voir [Comment citer](../../README.fr.md#comment-citer).

## Changer de langue, de thème et économiser les données

- **English** ou **Français**, en haut de page, change la langue. Les citations restent en anglais.
- **Système**, **Clair** ou **Sombre** change le thème. Ce choix est mémorisé dans ce navigateur.
- **Mode économie de données** ouvre la carte simple et ne charge les années antérieures que lorsque vous le demandez.

## Partager une vue

1. Composez la vue voulue.
2. Choisissez **Partager le lien** en haut de page. Le lien copié désigne l’édition de données.
3. Si un lien désigne une édition indisponible, l’application le signale et affiche l’édition en cours.

Le thème ne fait pas partie du lien.

## Limites

- **Pas de flux par partenaire** dans cette édition : ni cartes de flux, ni tableaux de partenaires, ni parts régionales, ni CSV par partenaire.
- **Couleurs de la légende :** les pastilles de classes sont hachurées au lieu d’être colorées. Fiez-vous à l’ordre des intervalles et au tableau des valeurs.
- **« Expérimental » :** la plupart des séries (326 sur 334) portent ce statut. Les séries MODIS de couverture des sols le précisent aussi dans leur nom.
- **Pas de classement** pour les séries MODIS de couverture des sols, l’indice mensuel des prix alimentaires ni les séries des recensements agricoles. Les régions et les groupes ne sont jamais classés.
- **Les valeurs calculées** sont des calculs d’AgriNexus et non des statistiques FAOSTAT.
- **Accessibilité :** la cible est le niveau AA des WCAG 2.2 ; la vérification manuelle reste à faire.
