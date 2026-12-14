# Recette Python : téléchargement en masse FAOSTAT et contrôle d’harmonisation

Recette autonome, sans identifiants, montrant comment :

1. Lire le catalogue officiel des archives FAOSTAT (`datasets_E.json`) et trouver l’URL ZIP d’un domaine sans inventer de point de terminaison.
2. Vérifier le protocole HTTPS et l’hôte officiel (`bulks-faostat.fao.org`), puis enregistrer la taille en octets et l’empreinte SHA-256 de l’archive.
3. Ouvrir de façon sûre le membre `*All_Data_(Normalized).csv` (en refusant toute traversée de chemin), conserver les drapeaux d’observation FAOSTAT et traiter les valeurs manquantes comme `null` (jamais zéro).
4. Effectuer un contrôle d’harmonisation : retirer l’apostrophe initiale de `Area Code (M49)` (par exemple `'854` → `854`) et compter les lignes par drapeau (`Flag`).

Cette recette n’importe **aucun** code d’AgriNexus et ne nécessite ni compte, ni connexion, ni clé d’API.

## Chaîne d’outils épinglée

- Python `3.12` (`pyproject.toml`, `uv.lock`)
- Bibliothèque standard uniquement (aucune dépendance tierce à l’exécution)

## Exécution en CI (jeux de test synthétiques, hors ligne)

```bash
npm run recipes:test
```

Sortie synthétique attendue : [`expected/qcl-fixture-summary.json`](expected/qcl-fixture-summary.json) (étiquetée `"synthetic": true` ; il ne s’agit pas de statistiques FAOSTAT réelles).

## Exécution manuelle sur les téléchargements en masse FAOSTAT en ligne

Les téléchargements réseau en direct ne sont **pas** exécutés en CI. Exécutez manuellement :

```bash
uv run --project recipes/python python recipes/python/faostat_bulk_check.py --domain QCL
```

Version anglaise : [`README.md`](README.md).
