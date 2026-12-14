# Recette R : téléchargement en masse FAOSTAT et contrôle de synthèse

Recette autonome en R de base, sans identifiants, montrant comment :

1. Lire le catalogue officiel des archives FAOSTAT (`datasets_E.json`) et trouver l’URL ZIP d’un domaine sans inventer de point de terminaison.
2. Vérifier le protocole HTTPS et l’hôte officiel (`bulks-faostat.fao.org`), puis enregistrer la taille en octets et l’empreinte SHA-256 de l’archive.
3. Extraire de façon sûre `*All_Data_(Normalized).csv` (en refusant toute traversée de chemin), lire toutes les colonnes en chaînes de caractères afin de préserver les zéros initiaux et les chaînes vides, conserver les drapeaux FAOSTAT et distinguer les valeurs manquantes de zéro.
4. Retirer l’apostrophe initiale de `Area Code (M49)` (par exemple `'854` → `854`) et compter les lignes par drapeau (`Flag`).

Cette recette n’importe **aucun** code d’AgriNexus et ne nécessite ni compte, ni connexion, ni clé d’API.

## Chaîne d’outils épinglée

- R `4.4.3` en CI (`r-lib/actions/setup-r`, `DESCRIPTION` épingle `R >= 4.4.0`)
- R de base uniquement (aucun paquet CRAN externe)

## Exécution en CI (jeux de test synthétiques, hors ligne)

```bash
AGRINEXUS_REQUIRE_R=1 npm run recipes:test
```

Sortie synthétique attendue : [`expected/qcl-fixture-summary.json`](expected/qcl-fixture-summary.json) (étiquetée `"synthetic": true` ; il ne s’agit pas de statistiques FAOSTAT réelles).

## Exécution manuelle sur les téléchargements en masse FAOSTAT en ligne

Les téléchargements réseau en direct ne sont **pas** exécutés en CI. Exécutez manuellement :

```bash
Rscript recipes/r/faostat_summary.R --domain QCL
```

Version anglaise : [`README.md`](README.md).
