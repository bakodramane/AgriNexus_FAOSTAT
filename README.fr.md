# AgriNexus : explorer le potentiel des données FAOSTAT

[English](README.md) · **Français**

Un atlas analytique indépendant et open source qui met en valeur le potentiel des données FAOSTAT au moyen de cartes interactives, de statistiques intégrées et d’outils d’analyse reproductibles.

Description publique officielle, en anglais :

> An independent open-source analytical atlas showcasing the potential of FAOSTAT data through interactive maps, integrated statistics and reproducible analytical tools.

> AgriNexus est un projet indépendant et open source de Dramane Bako. Ce n’est pas un produit officiel de l’Organisation des Nations Unies pour l’alimentation et l’agriculture (FAO) ni des Nations Unies, et il n’est pas approuvé par elles.

Pour les statistiques officielles, consultez [FAOSTAT](https://www.fao.org/faostat/fr/).

## Où en est le projet

**AgriNexus n’est pas en ligne.** Il n’existe ni site public ni édition de données publiée. Les chiffres et les captures d’écran de ce dépôt décrivent l’édition candidate locale `2026-12-agri-fs-climate-18`, dont la publication n’a pas été approuvée. Les décisions en attente figurent sous « Owner actions » dans [l’état du projet](docs/PROJECT_STATUS.md) (en anglais).

## Ce que couvre l’atlas

Ces chiffres proviennent du manifeste de `2026-12-agri-fs-climate-18` :

- **334 séries** : 220 publiées dans FAOSTAT, 111 calculées par AgriNexus et 3 issues d’une source complémentaire.
- **369 zones géographiques** (pays, territoires, zones historiques, régions et groupes).
- **2 823 210 observations.**

| Contenu | Sources de cette édition |
|---|---|
| Agriculture, terres et intrants | FAOSTAT QCL, RL, RFN, RP, WCAD, OA |
| Sécurité alimentaire, alimentation et prix | FAOSTAT FS, CAHD, CP |
| Totaux du commerce et bilans alimentaires | FAOSTAT TCL, FBS |
| Climat et ressources | FAOSTAT ET, GT, SDGB, LC |
| Nutrition des enfants (source complémentaire) | Estimations conjointes de la malnutrition infantile de l’UNICEF, de l’OMS et de la Banque mondiale |
| Fonds de carte (source complémentaire) | Natural Earth |

Cela représente 15 des 69 domaines FAOSTAT du catalogue de téléchargement de la FAO au 14 décembre 2026. Le Catalogue des données de l’application recense les autres et renvoie vers la FAO.

**Absents de cette édition :**

- **Les flux bilatéraux entre partenaires** (matrice détaillée du commerce de FAOSTAT) : cartes de flux, tableaux de partenaires, parts régionales et fichiers CSV par partenaire. Les conditions de tiers sont à l’examen (« owner action 12 »). Le module Commerce ne présente que les totaux nationaux.
- **L’emploi agricole** (FAOSTAT OEA) est réservé.
- **L’insécurité alimentaire aiguë** (IPC et Cadre harmonisé) : aucune donnée. Aucune phase n’est affichée ni déduite.

## Modules

### Vue d’ensemble

La dernière valeur mondiale publiée de cinq indicateurs, chacune avec sa période, son unité, son statut et sa source.

![Page d’accueil en anglais : navigation, recherche et premières cartes de chiffres mondiaux avec période, unité, statut et source](docs/screenshots/overview--2026-12-agri-fs-climate-18.png)

### Agriculture

Cultures, élevage, utilisation des terres, intrants et structure des exploitations par pays : carte, classement, évolution et téléchargements.

![Carte mondiale de la production de blé en 2024, colorée par classes de valeurs, avec sa légende : une pastille colorée par classe](docs/screenshots/agriculture--2026-12-agri-fs-climate-18.png)

### Sécurité alimentaire

Sous-alimentation, expérience de l’insécurité alimentaire, coût d’une alimentation saine, nutrition et prix des aliments. Des mesures de nature différente ne sont jamais combinées.

![Carte mondiale de la prévalence de la sous-alimentation, 2023–2025, avec des hachures pour les valeurs publiées sous un seuil, et sa légende avec une pastille colorée par classe](docs/screenshots/food-security--2026-12-agri-fs-climate-18.png)

### Commerce

Les importations et exportations de chaque zone telles qu’elle les déclare, les soldes, les valeurs unitaires et les bilans alimentaires. Les flux par partenaire ne figurent pas dans cette édition.

![Fin du tableau des importations nationales de blé, boutons de téléchargement et avis indiquant que les données bilatérales de l’Égypte sont retenues](docs/screenshots/trade--2026-12-agri-fs-climate-18.png)

### Climat et ressources

Variation de la température des terres, émissions par périmètre, eau, irrigation et couverture des sols. Chaque série conserve sa période de référence, son périmètre et sa période.

![Carte mondiale de la variation de la température des terres pour l’année météorologique 2025, avec sa légende : une pastille colorée par classe](docs/screenshots/climate--2026-12-agri-fs-climate-18.png)

### Comparer

Un indicateur pour deux à cinq zones, deux cartes côte à côte, un nuage de points accompagné de ses précautions de lecture et des récits d’analyse prêts à l’emploi.

![Courbes de la production de fèves de cacao en Côte d’Ivoire, au Ghana et au Nigéria de 1961 à 2024](docs/screenshots/compare--2026-12-agri-fs-climate-18.png)

### Profil de pays

Une zone à travers les modules thématiques. Chaque fiche garde sa période, son unité, son statut et sa source ; rien n’est agrégé en score.

![Profil du Burkina Faso avec les boutons de téléchargement et les premières fiches de production](docs/screenshots/profile--2026-12-agri-fs-climate-18.png)

### Catalogue des données

Chaque indicateur de l’édition avec sa définition, sa licence et sa citation, les domaines FAOSTAT non encore intégrés et une galerie d’exemples.

![Catalogue des données, en anglais : nombre de domaines FAOSTAT intégrés, boutons de section et filtres](docs/screenshots/catalogue--2026-12-agri-fs-climate-18.png)

### Construire avec FAOSTAT

Une boîte à outils pour les développeurs et les analystes : la procédure de téléchargement en masse de FAOSTAT et des [recettes](recipes/) autonomes en Python, R et TypeScript, sans compte.

![Page « Build with FAOSTAT », en anglais : avis d’indépendance et première étape du téléchargement en masse](docs/screenshots/build--2026-12-agri-fs-climate-18.png)

### Français, thème sombre et téléphones

| Interface en français | Thème sombre |
|---|---|
| ![Interface en français : carte de la prévalence de la sous-alimentation, avec sa légende](docs/screenshots/food-security-fr--2026-12-agri-fs-climate-18.png) | ![Thème sombre : carte de la production de maïs, avec sa légende](docs/screenshots/agriculture-dark--2026-12-agri-fs-climate-18.png) |

| Téléphone : carte | Téléphone : navigation | Téléphone : profil | Téléphone : avis sur le commerce |
|---|---|---|---|
| ![Téléphone, 360 px de large : carte de la production de blé et sa légende](docs/screenshots/phone-agriculture--2026-12-agri-fs-climate-18.png) | ![Téléphone, 360 px de large : en-tête, navigation et introduction du module de sécurité alimentaire](docs/screenshots/phone-food-security--2026-12-agri-fs-climate-18.png) | ![Téléphone, 360 px de large : profil du Burkina Faso, une fiche par ligne](docs/screenshots/phone-profile--2026-12-agri-fs-climate-18.png) | ![Téléphone, 360 px de large : avis indiquant que les données bilatérales sont retenues](docs/screenshots/phone-trade--2026-12-agri-fs-climate-18.png) |

La provenance des images est décrite dans [docs/screenshots](docs/screenshots/README.md). Pour des consignes pas à pas, lisez le [guide d’utilisation](docs/user/GUIDE.fr.md).

## Accéder vous-même aux données : l’API FAOSTAT

AgriNexus construit ses versions à partir des téléchargements en masse de FAOSTAT. Il interroge aussi FAOSTAT par son API, avec des identifiants de développeur, pour le catalogue des domaines et les listes de codes.

Toute personne peut demander un accès développeur sur le [portail développeur de l’API FAOSTAT](https://www.fao.org/faostat/fr/#developer-portal) (fao.org), qui propose un constructeur de requêtes et la documentation de l’API. Les données sont fournies selon les [conditions d’utilisation de la base de données statistiques de la FAO](https://www.fao.org/contact-us/terms/db-terms-of-use/fr/) (fao.org).

Un exemple minimal : connectez-vous, puis demandez la production de blé de l’Italie en 2022 (domaine QCL, zone 106, produit 15, élément 2510 comme dans l’exemple du portail ; les codes d’élément de l’API peuvent différer de ceux des fichiers en masse : vérifiez-les dans le constructeur de requêtes).

```bash
curl -X POST https://faostatservices.fao.org/api/v1/auth/login \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "username=<YOUR_ACCOUNT_EMAIL>" \
  --data-urlencode "password=<YOUR_PASSWORD>"

curl "https://faostatservices.fao.org/api/v1/en/data/QCL?area=106&item=15&element=2510&year=2022" \
  -H "Authorization: Bearer <YOUR_ACCESS_TOKEN>"
```

La réponse de connexion renvoie le jeton d’accès dans le champ `AuthenticationResult.AccessToken` ; il dure 60 minutes. Remplacez chaque marque entre chevrons par votre propre valeur et gardez votre jeton confidentiel. La FAO signale trois bibliothèques développées par la communauté pour l’API : le paquet Python [faostat](https://pypi.org/project/faostat/), le paquet R [FAOSTAT](https://cran.r-project.org/package=FAOSTAT) et [faostat-mcp](https://github.com/berba-q/faostat-mcp). Ce sont des projets communautaires : AgriNexus ne les maintient pas et ne les recommande pas.

> AgriNexus est un projet indépendant et open source de Dramane Bako. Ce n’est pas un produit officiel de l’Organisation des Nations Unies pour l’alimentation et l’agriculture (FAO) ni des Nations Unies, et il n’est pas approuvé par elles.

## Comment les valeurs sont étiquetées

- Chaque indicateur indique son origine : **publié par la FAO dans FAOSTAT**, **d’une source complémentaire** (nommée) ou **calculé par AgriNexus**, avec la méthode. Les valeurs calculées ou complémentaires ne sont pas des statistiques FAOSTAT.
- **Une valeur manquante n’est pas un zéro.** Une valeur manquante, supprimée ou sans objet reste vide dans les tableaux et les fichiers.
- **Les drapeaux et les statuts sont conservés** (observée, estimée, imputée, modélisée, par exemple), avec les bornes lorsque l’éditeur les fournit.
- **Les valeurs censurées sont affichées telles que publiées.** Une valeur telle que `<2,5` est un seuil de déclaration : elle n’est ni classée ni colorée comme un nombre.

## Limites connues de cette édition

- **Mention « expérimental » :** l’application attribue à 326 des 334 séries le statut « experimental » de son registre des séries. Seules les séries de température, d’émissions et d’eau ne le portent pas.
- **Classement :** neuf séries ne sont pas classées : les deux séries MODIS de couverture des sols, l’indice mensuel des prix alimentaires et les six séries des recensements agricoles. Les autres séries dites expérimentales sont classées.

## Accessibilité, faible débit et vie privée

- **Accessibilité :** la cible est le niveau AA des WCAG 2.2. C’est un objectif et non une déclaration de conformité : des contrôles automatiques font partie des tests, mais la vérification manuelle avec lecteur d’écran et sur téléphone reste à faire (« owner action 15 »). Voir [le bilan d’accessibilité](docs/ACCESSIBILITY_REVIEW.md) (en anglais).
- **Mode économie de données :** les cartes s’ouvrent en carte simple et les années antérieures ne se chargent qu’à la demande. Les temps de chargement mesurés figurent dans [les performances](docs/PERFORMANCE.md) (en anglais).
- **Vie privée :** ni compte, ni cookie, ni traceur, ni envoi de fichier, ni serveur propre au projet. Le choix du thème est conservé dans le stockage local de votre navigateur. Voir [la sécurité](docs/SECURITY.md) (en anglais).

## Comment citer

**L’atlas.** Indiquez l’auteur, le titre, le dépôt, l’édition de données utilisée et la date de consultation :

> Dramane Bako. *AgriNexus: Exploring the Power of FAOSTAT Data*. https://github.com/bakodramane/AgriNexus_FAOSTAT. Édition de données [identifiant de l’édition]. Consulté le [date].

L’application affiche l’identifiant de l’édition sur la page Vue d’ensemble. L’édition candidate actuelle, `2026-12-agri-fs-climate-18`, n’est pas publiée. Le fichier [CITATION.cff](CITATION.cff) reprend les mêmes informations sur le projet.

**Les données.** Citez la source d’origine et non AgriNexus. Copiez la citation que l’application affiche pour l’indicateur : dans le Catalogue des données, sous « Édition source, licence et citation », dans « Reproduire cette vue » ou dans le téléchargement « Sources et licences (JSON) ». Les citations sont en anglais dans les deux langues. Par exemple, pour la production végétale de cette édition :

> FAO. 2025. FAOSTAT: Production: Crops and livestock products. Accessed on 12 December 2026. https://www.fao.org/faostat/en/#data/QCL. Licence: CC BY 4.0.

## Pour les développeurs

- Commandes d’installation, de test et de construction : [CLAUDE.md, « Commands »](CLAUDE.md#commands).
- Construire et publier une édition de données : [docs/RELEASING.md](docs/RELEASING.md).
- Recettes autonomes : [recipes/](recipes/).
- Cahier des charges, décisions et état d’avancement : [docs/](docs/), à commencer par [le cahier des charges](docs/agent/BUILD_BRIEF.md) et [l’état du projet](docs/PROJECT_STATUS.md). Ces documents sont en anglais.

## Licences

- **Code :** [LICENSE](LICENSE) (licence Apache 2.0).
- **Code tiers et code repris :** [NOTICE](NOTICE).
- **Données :** chaque source a ses propres conditions, consignées dans [le registre des licences](docs/LICENCE_REGISTER.md). La licence du code ne couvre pas les données.
