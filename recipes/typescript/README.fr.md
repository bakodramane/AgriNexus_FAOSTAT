# Recette TypeScript : charger et vérifier l’empreinte d’un fragment d’édition AgriNexus

Recette autonome TypeScript sous Node 24, sans identifiants, montrant comment :

1. Lire `current.json` depuis une URL publique d’édition AgriNexus ou un répertoire d’édition local.
2. Lire `entry.json` (ou `manifest.json`) et vérifier son empreinte SHA-256 par rapport au pointeur.
3. Lire `index/series/<series_id>.json` et le fragment JSON de la décennie la plus récente, en vérifiant l’empreinte SHA-256 et la taille en octets à chaque étape.
4. Afficher un échantillon d’observations avec la période d’origine, les drapeaux et `source_release_id`, en conservant les valeurs manquantes à `null` (`status: "missing"`) et les valeurs censurées (telles que `<2.5`) telles quelles en texte (`numeric_value: null`).

Cette recette n’importe **aucun** code d’AgriNexus et ne nécessite aucun paquet npm externe (Node 24 exécute directement TypeScript).

## Chaîne d’outils épinglée

- Node `24` (`package.json` `engines.node: ">=24 <25"`)
- Modules intégrés Node uniquement (aucune dépendance externe)

## Exécution en CI (édition de test synthétique servie localement en HTTP)

```bash
npm run recipes:test
```

Sortie synthétique attendue : [`expected/fs-fixture-observations.json`](expected/fs-fixture-observations.json) (étiquetée `"synthetic": true` ; il ne s’agit pas de statistiques FAOSTAT réelles).

## Exécution manuelle sur une édition AgriNexus locale ou publiée

Sur un répertoire local d’éditions (contenant `current.json` et `<release_id>/`) :

```bash
node recipes/typescript/read_release_shard.ts --releases-dir releases --series faostat.fs.210041.6121
```

Sur un serveur HTTP statique exposant `/data/` :

```bash
node recipes/typescript/read_release_shard.ts --base-url https://example.org/data --series faostat.fs.210041.6121
```

Version anglaise : [`README.md`](README.md).
