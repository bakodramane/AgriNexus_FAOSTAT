# Guide d’utilisation d’AgriNexus

[English](GUIDE.md) · **Français**

> AgriNexus est un projet indépendant et open source de Dramane Bako. Ce n’est pas un produit officiel de l’Organisation des Nations Unies pour l’alimentation et l’agriculture (FAO) ni des Nations Unies, et il n’est pas approuvé par elles.

Ce guide décrit le code actuel, vérifié avec l’édition de données `2026-12-faostat-ne-21`. Le site déployé à l’adresse <https://bakodramane.github.io/AgriNexus_FAOSTAT/> montre les mêmes données, mais il a encore la version du 21 décembre 2026 : certaines étapes ci-dessous (la carte de la page d’accueil, le menu Paramètres, les filtres de tableaux et le panneau de filtres sur téléphone) n’y apparaissent qu’après un nouveau déploiement par le propriétaire. Pour suivre ce guide dès maintenant, il faut une version construite en local (voir [le README](../../README.fr.md#pour-les-développeurs)).

**Sommaire :** [Commencer par l’accueil](#commencer-par-la-page-daccueil) · [Trouver un indicateur](#trouver-un-indicateur) · [Lire une carte](#lire-une-carte-et-sa-légende) · [Trouver une ligne](#trouver-une-ligne-dans-un-tableau) · [Filtres sur téléphone](#utiliser-les-filtres-sur-téléphone) · [Comparer des zones](#comparer-des-zones) · [Suivre une culture](#suivre-une-culture-de-la-production-au-commerce) · [Catalogue](#utiliser-le-catalogue-des-données) · [Exporter et citer](#exporter-avec-les-citations) · [Langue, thème, débit](#changer-de-langue-de-thème-et-économiser-les-données) · [Partager](#partager-une-vue) · [Limites](#limites)

## Commencer par la page d’accueil

1. Ouvrez le site, ou choisissez **Vue d’ensemble** dans la navigation. Vous voyez d’abord une carte mondiale de la production de céréales, pour la dernière année où la plupart des zones ont un nombre. La ligne sous la carte dit quelle année est affichée et pourquoi.
2. À côté de la carte (en dessous, sur téléphone), la **légende** vient en premier, puis la fiche **Zone sélectionnée**. Sélectionnez un pays sur la carte pour y voir sa valeur et ses détails.
3. **Grands chiffres mondiaux** présente cinq indicateurs, chacun avec sa période, son unité, son statut et sa source. Les périodes diffèrent et les valeurs ne sont jamais combinées. Trois s’affichent en entier. Ouvrez **Autres chiffres clés (2)** pour les deux autres.
4. Plus bas, **Par où commencer** propose une carte pour chaque thème : Agriculture, Sécurité alimentaire, Commerce et Climat et ressources.

![La page d’accueil, en anglais : la carte mondiale de la production de céréales avec sa légende, et le panneau avec la fiche de la zone sélectionnée et les cartes des grands chiffres mondiaux](../screenshots/home--2026-12-faostat-ne-21.png)

### La navigation et les Paramètres

- Les noms des modules courent en haut de chaque page. Quand ils ne tiennent pas, ils se rangent derrière un bouton **Menu**. La page en cours est marquée et en gras.
- **Paramètres**, en haut à droite, indique la langue utilisée, par exemple « Paramètres · FR ». Il contient la langue, le thème et le mode économie de données (voir [Changer de langue, de thème et économiser les données](#changer-de-langue-de-thème-et-économiser-les-données)).
- **Partager le lien** copie l’adresse de la vue que vous avez composée.

![La page d’accueil, en anglais, avec le menu Paramètres ouvert : langue, thème et mode économie de données](../screenshots/home-settings--2026-12-faostat-ne-21.png)

## Trouver un indicateur

1. Saisissez votre recherche dans le champ en haut de la page, par exemple « production de blé ».
2. Choisissez un résultat. Un indicateur s’ouvre dans le Catalogue des données ; un pays ouvre son profil.
3. Sur la page de l’indicateur, choisissez **Ouvrir dans Agriculture** (ou dans le module proposé).

Vous pouvez aussi ouvrir un module, puis choisir un **Thème** et un **Indicateur**.

## Lire une carte et sa légende

1. Ouvrez **Agriculture** et choisissez la production de blé.
2. Lisez le titre : il nomme l’indicateur et la période. La ligne de couverture indique combien de zones ont un nombre.
3. La légende, sous la carte, énumère les classes de valeurs de la plus faible à la plus forte, puis « Aucune donnée ». S’il y a lieu, elle mentionne aussi les valeurs déclarées sans nombre et les zones contestées.
4. Une zone hachurée sur la carte n’a pas de nombre à colorer, par exemple une valeur publiée sous la forme `<2,5`. Ce n’est pas un zéro.
5. Les valeurs exactes figurent dans **Valeurs par zone**, sous la carte. Sélectionnez un nom de pays pour voir son évolution.

![Carte de la prévalence de la sous-alimentation, en anglais, avec des zones hachurées là où la valeur est publiée sous un seuil, et sa légende avec une pastille colorée par classe](../screenshots/food-security--2026-12-faostat-ne-21.png)

Les boutons **Période précédente** et **Période suivante** font défiler le temps, **Évolution entre deux périodes** cartographie un écart, et **Carte simple** convient si la carte interactive est lente.

## Trouver une ligne dans un tableau

1. **Valeurs par zone** (ainsi que le tableau des évolutions et celui des partenaires commerciaux) commence par les 25 premières lignes, pour que le tableau reste court. Une ligne au-dessus dit combien de lignes vous voyez : « 25 lignes affichées sur 203 ».
2. Saisissez une partie d’un nom dans **Filtrer par nom**. Les majuscules et les accents n’ont pas d’importance : « cote » trouve « Côte d’Ivoire ». Un pays garde son rang du tableau complet, si bien qu’une ligne filtrée montre toujours la place du pays.
3. Choisissez **Afficher les N lignes** pour voir toutes les lignes, puis **Afficher les 25 premières** pour revenir.
4. Une fine barre sous chaque valeur montre sa taille par rapport à la plus grande valeur du tableau complet. Le tableau n’en dessine pas quand une valeur est négative ou que les unités diffèrent.
5. Une ligne sous le filtre rappelle que les téléchargements contiennent toutes les lignes, quels que soient le filtre et les lignes affichées.

![Le tableau de la production de blé par zone, en anglais, avec « Fra » saisi dans le filtre par nom, une ligne affichée et les barres](../screenshots/agriculture-table--2026-12-faostat-ne-21.png)

## Utiliser les filtres sur téléphone

Sur un écran de moins de 48 rem (768 px avec la taille de texte habituelle), les choix qui changent ce que la page montre se rangent derrière un bouton **Filtres**. Il indique **Filtres (2)** quand deux d’entre eux diffèrent de la vue de départ de la page.

1. Choisissez **Filtres**. Un panneau s’ouvre sur la page avec le thème, l’indicateur, ce qu’il faut montrer, le fonctionnement des classes de couleur et le mode de carte.
2. Faites vos choix. Ils s’appliquent au fur et à mesure, et la page derrière le panneau change avec eux.
3. Choisissez **Terminé** pour fermer le panneau. **Fermer** et la touche Échap le ferment aussi, et votre place dans la page est conservée.

Le curseur de période et les boutons de lecture restent sur la page elle-même. Sur un écran plus large, les mêmes choix sont sur la page et il n’y a pas de panneau.

![Le panneau de filtres ouvert sur Agriculture, sur téléphone, en anglais, avec un bouton Done](../screenshots/phone-filters--2026-12-faostat-ne-21.png)

## Comparer des zones

1. Ouvrez **Comparer** et choisissez un **Indicateur**.
2. Sous **Ajouter une zone**, choisissez un pays puis **Ajouter**. Il en faut au moins deux, cinq au plus.
3. Lisez le graphique et le tableau qui le suit. La courbe s’interrompt là où il n’y a pas de nombre. Avec une à quatre zones, chaque courbe porte son nom à son extrémité droite, à la dernière année qui a un nombre. Avec cinq zones, les noms restent dans la légende pour ne pas se chevaucher.
4. Survolez le graphique pour voir une infobulle qui liste toutes les zones pour cette année : la valeur avec son unité, les lettres de drapeau et le statut quand ce n’est pas une simple donnée observée. Une zone sans nombre cette année-là affiche « Pas de données », jamais 0.
5. Pour croiser deux indicateurs, choisissez **Comparer sur deux cartes** ou **Comparer en nuage de points**. Lisez les précautions qui accompagnent le nuage : une association n’est pas une cause.

![Courbes comparant la production de cacao de trois pays, en anglais](../screenshots/compare--2026-12-faostat-ne-21.png)

Le **Profil de pays** permet aussi de placer une zone à côté d’une région publiée.

## Suivre une culture, de la production au commerce

1. Ouvrez **Agriculture**, choisissez la production de blé et sélectionnez un pays.
2. Sous « Blé dans les autres modules », choisissez **Commerce : Blé**. Le pays et l’année sont conservés.
3. **Commerce** présente les totaux nationaux d’importation et d’exportation. Changez au besoin le **Flux** et la **Mesure**.
4. Ouvrez ensuite le bilan alimentaire du pays. Son groupe, « Blé et produits », est plus large que le produit échangé.

Les pays partenaires ne figurent pas dans cette édition. Sous **Partenaires commerciaux**, la page indique « Le commerce par partenaire est retenu dans cette édition », nomme chaque élément non affiché, en donne la raison en termes simples (FAOSTAT précise que la matrice détaillée du commerce peut comporter des conditions de redistribution supplémentaires, pas encore confirmées) et renvoie vers la source et la licence de ce domaine dans le Catalogue des données. Un élément retenu n’est pas un zéro.

![Page Commerce, en anglais, avec le message indiquant que le commerce par partenaire est retenu](../screenshots/trade--2026-12-faostat-ne-21.png)

## Utiliser le Catalogue des données

1. Ouvrez **Catalogue des données**.
2. L’onglet **Indicateurs** liste toutes les séries. Cherchez par code ou par nom, ou filtrez par domaine, thème, licence ou couverture.
3. Ouvrez un indicateur pour lire sa définition, son unité, sa couverture, sa licence et sa citation.
4. **Domaines FAOSTAT et feuille de route** montre les domaines absents de l’édition, avec des liens vers la FAO.
5. **Galerie d’exemples** ouvre des exemples rattachés à l’édition.

![Catalogue des données, en anglais, avec ses boutons de section et ses filtres](../screenshots/catalogue--2026-12-faostat-ne-21.png)

## Exporter avec les citations

1. Sous **Téléchargements**, prenez **Cette période (CSV)** ou **Toutes les périodes (CSV)**. Chaque ligne porte l’édition source, le statut et les drapeaux, mais pas le texte de la citation.
2. Prenez aussi **Sources et licences (JSON)** : ce fichier contient la citation, la licence et l’avertissement. Conservez-le avec le CSV.
3. **Exporter la carte** et **Exporter le graphique** enregistrent une image SVG ou PNG dont la légende mentionne la source, l’édition, la licence et l’avertissement, mais pas la citation complète.
4. Dans un **Profil de pays**, **Profil complet (CSV)** donne la citation sur chaque ligne, et **Imprimer la fiche pays** liste les sources.
5. **Reproduire cette vue** affiche les codes des séries, les citations, les téléchargements et une commande de recette.

Pour citer, voir [Comment citer](../../README.fr.md#comment-citer).

## Changer de langue, de thème et économiser les données

- Le bouton **Paramètres**, en haut à droite (il indique la langue en cours, par exemple « Paramètres · FR »), ouvre la langue, le thème et le mode économie de données.
- **English** ou **Français**, dans ce menu, change la langue. Les citations restent en anglais.
- **Système**, **Clair** ou **Sombre** change le thème. Ce choix est mémorisé dans ce navigateur.
- **Mode économie de données** ouvre la carte simple et ne charge les années antérieures que lorsque vous le demandez.

## Partager une vue

1. Composez la vue voulue.
2. Choisissez **Partager le lien** en haut de page. Le lien copié désigne l’édition de données.
3. Si un lien désigne une édition indisponible, l’application le signale et affiche l’édition en cours.

Le thème ne fait pas partie du lien.

## Limites

- **Pas de flux par partenaire** dans cette édition : ni cartes de flux, ni tableaux de partenaires, ni parts régionales, ni CSV par partenaire.
- **« Expérimental » :** la plupart des séries (326 sur 334) portent ce statut. Les séries MODIS de couverture des sols le précisent aussi dans leur nom.
- **Pas de classement** pour les séries MODIS de couverture des sols, l’indice mensuel des prix alimentaires ni les séries des recensements agricoles. Les régions et les groupes ne sont jamais classés.
- **Les valeurs calculées** sont des calculs d’AgriNexus et non des statistiques FAOSTAT.
- **Accessibilité :** la cible est le niveau AA des WCAG 2.2 ; la vérification manuelle reste à faire.
