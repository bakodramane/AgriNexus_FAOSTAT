# Branding, naming, and non-endorsement review (`R-BRAND-01` to `R-BRAND-07`)

Reviewed on 15 December 2026 during M5-11 (`tests/e2e/faostat-showcase.spec.ts` `[FS-05]`, `tests/unit/core/build.test.ts`, and static codebase audit).

## 1. Summary verdict

| Requirement | Rule | Status | Notes |
|---|---|---|---|
| `R-BRAND-01` | Independent product identity; descriptive reference to FAOSTAT only | **Pass (owner action 13 open)** | Primary product name is **AgriNexus**; `"FAOSTAT"` is used descriptively in the subtitle, navigation label (`Build with FAOSTAT`), recipe titles, source labels, and citations. Owner action 13 remains open for final confirmation before public release (D-12, D-130). |
| `R-BRAND-02` | Bilingual non-endorsement disclaimer visible on every page and in exports | **Pass** | Both English (`disclaimer-en`) and French (`disclaimer-fr`) disclaimers render in the persistent `<footer>` across all nine modules in both languages (verified by `[FS-05]` on fixtures and `-16`), inside `BuildModule`, and in exported metadata JSON and SVG/PNG captions. |
| `R-BRAND-03` | No FAO or UN logos, emblems, flags, or imitating visual identity | **Pass** | Zero FAO, UN, or third-party logo/image assets exist anywhere in `public/` or `src/`. Palette tokens (`#fbfbf8` / `#0b5a7a` light; `#141816` / `#8fd0ea` dark) are distinct from FAO/UN cyan-blue (`#009edb` / `#0071b9`). |
| `R-BRAND-04` | Official FAOSTAT portal links kept clear and separate | **Pass** | Persistent footer-adjacent official link (`https://www.fao.org/faostat/en/` and `/fr/`), Catalogue per-domain official links, and Build hub official links all point exclusively to `www.fao.org` and `bulks-faostat.fao.org` (verified HTTP 200 on `2026-12-15`, tested offline by `[FS-01]`). |
| `R-BRAND-05` | No third-party trademarks misrepresented as official endorsement | **Pass** | Supplementary publishers (UNICEF, WHO, World Bank, Natural Earth, UNSD, Eurostat) are named strictly as data sources or licence caveats. |
| `R-BRAND-06` | Clear provenance labels separating FAOSTAT, supplementary, and derived figures | **Pass** | Verified by `[FS-04]` across Agriculture, Food Security, Trade, Compare Stories (`story.*` derived figures with formula and `Hypothetical` badge), Catalogue, Example Gallery, and Reproduce panels. |
| `R-BRAND-07` | Zero claims of institutional adoption, endorsement, or official partnership | **Pass** | Verified across `index.html`, `src/i18n/messages/{en,fr}.ts`, `src/`, and `recipes/`. No text claims adoption by FAO, the UN, governments, or national statistical offices; `BuildModule` explicitly states `"no endorsement or institutional adoption is implied"`. |

---

## 2. Inventory of every `"FAOSTAT"` occurrence in UI, titles, and recipes

### 2.1 Document title and HTML metadata (`index.html`)

- `<title>`: `AgriNexus — Exploring the Power of FAOSTAT Data`
- `<meta name="description">`: `An independent open-source analytical atlas showcasing the potential of FAOSTAT data through interactive maps, integrated statistics and reproducible analytical tools.`

### 2.2 Persistent shell and module titles (`src/app/App.tsx`, `src/i18n/messages/{en,fr}.ts`)

- **App subtitle (`app.subtitle`):** `Exploring the Power of FAOSTAT Data` / `Explorer le potentiel des données FAOSTAT`
- **Official portal sentence (`shell.officialPrefix`, `shell.officialLinkLabel`, `shell.officialSuffix`):** `For official statistics, visit FAOSTAT.` / `Pour les statistiques officielles, consulter FAOSTAT.` linking to `https://www.fao.org/faostat/en/` or `https://www.fao.org/faostat/fr/`.
- **Navigation and page heading (`modules.build`):** `Build with FAOSTAT` / `Construire avec FAOSTAT` *(subject to owner action 13)*.

### 2.3 Data, provenance, and module UI copy (`src/i18n/messages/{en,fr}.ts`)

- **Release sources (`data.sources.faostat`):** `FAOSTAT {{domain}}`
- **Provenance labels (`indicator.provenance.*`, `stories.badges.provenance.faostat`, `catalogue.sourceOptions.faostat`):**
  - `Published by FAO in FAOSTAT.` / `Publié par la FAO dans FAOSTAT.`
  - `From a supplementary source, not FAOSTAT.` / `Provenant d’une source complémentaire, hors FAOSTAT.`
  - `Derived by AgriNexus from FAOSTAT values; not a published FAOSTAT statistic. Method: {{method}}.` / `Dérivé par AgriNexus à partir de valeurs FAOSTAT ; ce n’est pas une statistique FAOSTAT publiée. Méthode : {{method}}.`
- **Module introductions and methodological notes:**
  - `agriculture.intro`, `foodSecurity.intro`, `trade.intro`, `trade.coverage.intro`, `trade.regions.note`, `trade.foodBalance.{group,noGroup,notFs}`, `thread.same`, `indicator.methods.per_capita`, `climate.{aquastat,irrigationSource,waterStress}`, `profile.trade.{intro,suppliers.note}`, `stories.notes.fbsVsFsDependency`.
- **Data Catalogue and Universal Search (`search.kinds.domain`, `catalogue.*`):**
  - Domain filter/tab headings (`FAOSTAT domain`, `FAOSTAT domains & roadmap ({{count}})`), exact live-domain counts (`catalogue.coverageBanner`), explicit non-completeness statement (`AgriNexus never implies complete FAOSTAT coverage. Domains outside this release stay linked to FAO’s official portal.`), `Official FAOSTAT page` links, `Supplementary non-FAOSTAT sources`, glossary heading (`FAOSTAT observation flags`), and cross-link (`Reproduce with FAOSTAT recipes`).
- **Example Gallery (`gallery.*`):**
  - Descriptive references to FAOSTAT QCL, FS, CAHD, TCL, TM, FBS, RL, SDGB, ET, and GT input series in step descriptions and formula notes.
- **Build with FAOSTAT hub (`build.*`):**
  - Descriptive banner note (`build.brand.descriptiveNote`), portal link (`Official FAOSTAT portal (fao.org)`), bulk-download section (`Verified FAOSTAT bulk-download workflow`), API section (`Official FAOSTAT API documentation`, announcement and sign-in links noting account sign-in is required), recipe titles (`Python: FAOSTAT bulk download and harmonisation check`, `R: FAOSTAT bulk download and summary check`), and capacity-development comparison (`International estimates (FAOSTAT)` vs national statistics, `National vs FAOSTAT reconciliation log header (CSV)`).
- **Exports and Reproduce panel (`exportImage.caption.*`, `reproduce.*`):**
  - Derived caption note (`Derived by AgriNexus ({{method}}); not a published FAOSTAT figure.`), synthetic fixture warning (`Synthetic test fixture data — not real FAOSTAT statistics.`), TM third-party caveat (`Detailed trade matrix (FAOSTAT TM, L-02): FAO notes that data obtained from UNSD (UN Comtrade) and Eurostat may carry third-party redistribution terms.`), bilateral-absent notice (`reproduce.bilateralAbsent`), and Build hub cross-link (`Open Build with FAOSTAT recipes`).

### 2.4 Standalone recipes (`recipes/`)

- **Python (`recipes/python/`):**
  - `README.md`: `# Python recipe: FAOSTAT bulk download and harmonisation check`
  - `README.fr.md`: `# Recette Python : téléchargement en masse FAOSTAT et contrôle d’harmonisation`
  - `faostat_bulk_check.py`: docstrings and CLI help text referencing `bulks-faostat.fao.org` and FAOSTAT flags; synthetic expected output (`expected/qcl-fixture-summary.json`) explicitly labelled `"synthetic": true` and `"Synthetic fixture output - not real FAOSTAT statistics."`.
- **R (`recipes/r/`):**
  - `README.md`: `# R recipe: FAOSTAT bulk download and summary check`
  - `README.fr.md`: `# Recette R : téléchargement en masse FAOSTAT et contrôle de synthèse`
  - `faostat_summary.R`: comments referencing `bulks-faostat.fao.org` and FAOSTAT flags; synthetic expected output (`expected/qcl-fixture-summary.json`) explicitly labelled `"synthetic": true` and `"Synthetic fixture output - not real FAOSTAT statistics."`.
- **TypeScript (`recipes/typescript/`):**
  - `README.md` / `README.fr.md` / `read_release_shard.ts`: references default fixture series `faostat.fs.210041.6121` and labels synthetic output `"Synthetic fixture output - not real FAOSTAT statistics."`.

---

## 3. Non-endorsement wording (EN and FR)

Rendered in the persistent shell `<footer>` on every module regardless of interface language (`src/app/App.tsx`, `data-testid="disclaimer-en"` and `data-testid="disclaimer-fr"`), with `{{developer}}` populated from `DEVELOPER_NAME` (D-11):

- **English (`disclaimer.text`):**
  > AgriNexus is an independent open-source project by `{{developer}}`. It is not an official product of the Food and Agriculture Organization of the United Nations (FAO) or the United Nations, and is not endorsed by them.
- **French (`disclaimer.text`):**
  > AgriNexus est un projet indépendant et open source de `{{developer}}`. Ce n’est pas un produit officiel de l’Organisation des Nations Unies pour l’alimentation et l’agriculture (FAO) ni des Nations Unies, et il n’est pas approuvé par elles.

Additional explicit non-adoption wording on the `"Build with FAOSTAT"` hub (`build.brand.disclaimer`, `data-testid="build-brand-banner"`):

- **English:**
  > AgriNexus is an independent open-source project by `{{developer}}`. It is not an official product of FAO or the United Nations, and no endorsement or institutional adoption is implied.
- **French:**
  > AgriNexus est un projet open source indépendant réalisé par `{{developer}}`. Ce n’est pas un produit officiel de la FAO ni des Nations Unies, et aucune approbation ou adoption institutionnelle n’est sous-entendue.

---

## 4. Visual identity, logos, and colour check (`R-BRAND-03`)

- **Logos and emblems:** Zero `.svg`, `.png`, `.jpg`, `.webp`, or `.ico` logo assets exist in `public/` or `src/`. No FAO emblem, UN emblem, or agency mark is embedded, linked, or mimicked.
- **Colour palette (`src/app/app.css`):**
  - Light theme: warm off-white page (`#fbfbf8`), crisp white cards (`#ffffff`), dark charcoal-green text (`#1b1f1d`), muted slate-green (`#4a524d`), deep slate-teal link/accent (`#0b5a7a`).
  - Dark theme: deep charcoal-green page (`#141816`), dark card surface (`#1b211e`), off-white text (`#ecefea`), light muted slate (`#b8c0ba`), pale sky link/accent (`#8fd0ea`).
  - Distinct from FAO/UN institutional cyan-blue branding (`#009edb` / `#0071b9`).
- **22 December 2026 update (D-146, D-148):** the owner approved an interface palette and a wordmark for the UI/UX work (`docs/agent/UI_UX_IMPROVEMENT_PROMPT.md`).
  - Brand colour forest green (`#1a5c38` light, `#7fcf9f` dark), held in `src/ui/tokens.css`. Theme accents: `#00826a`, `#9a6c00`, `#1f6fd0`, and `#c0447a` (light). The Trade accent is a mid blue used only for rules, icons, and borders; FAO and UN cyan-blue is not used for any brand or accent token.
  - A simple self-drawn wordmark is approved: inline SVG drawn for this project, unlike the FAO and UN emblems (no wreath, globe, wheat-ear circle, or laurel), without "FAOSTAT" in it. UX-03 must re-check `R-BRAND-03` against this section when it lands the mark.
- **UX-03 note (22 December 2026): the wordmark is in, and `R-BRAND-03` is re-checked. Owner checkpoint: the owner has to see the mark before merge.**
  - What it is (`src/app/Wordmark.tsx`): an inline SVG, 28 px, `aria-hidden`: a rounded square in `--brand` with a white "A" (two strokes and a crossbar), beside the name "AgriNexus" as live text in `--brand`. Under forced colours the tile takes CanvasText and the strokes Canvas; in print it is black and white.
  - Re-check against D-148 and `R-BRAND-03`: no "FAOSTAT" in or beside the mark (the subtitle line below the name is the existing descriptive subtitle); no wreath, globe, wheat-ear circle, or laurel; no FAO or UN blue (the only colour is the brand green, `#1a5c38` light and `#7fcf9f` dark); no emblem, flag, or imitation of an institutional mark; no raster logo file (`public/` and `src/` still hold no `.svg`, `.png`, `.jpg`, `.webp`, or `.ico` image; the mark is drawn in JSX). Result: **Pass; approved by the owner, 22 December 2026.**
  - Brand link: the wordmark links to the Overview, as the first stop after the skip link. The navigation label "Build with FAOSTAT" is unchanged (owner action 13 stays open).

- **UX-04 note (22 December 2026): the nine module icons (`src/ui/icons/module.tsx`) are re-checked against `R-BRAND-03`.** Each is a 20 px line drawing in `currentColor`, `aria-hidden`, with no text, drawn for this project. None uses a wreath, laurel, wheat-ear circle, globe, or any FAO or UN emblem; none contains an ear of grain.
  - Overview: four rounded tiles.
  - Agriculture: a sprout, a stem with two leaves.
  - Food security: a bowl with two curls of steam.
  - Trade: two arrows pointing opposite ways.
  - Climate & Resources: a thermometer with two scale ticks.
  - Compare: two columns of different height on one baseline.
  - Country profile: a place marker.
  - Data catalogue: a bulleted list.
  - Build with FAOSTAT: angle brackets with a slash.
  - Colour: the four themed icons take the D-146 accent and the other five the brand green; each sits beside the module's visible name, and under forced colours all are CanvasText. The name "Build with FAOSTAT" is unchanged (owner action 13 stays open).

---

## 5. No adoption or official-partnership claims (`R-BRAND-07`)

- Audited `index.html`, `src/i18n/messages/{en,fr}.ts`, `src/features/build/BuildModule.tsx`, and `recipes/**/*.md`.
- Zero statements claim FAO, UN, government, or NSO adoption, endorsement, certification, or official partnership.
- The capacity-development section (`build.capacity.*`) describes only how external teams *can adapt* the open-source static workflow alongside their own national statistics and explicitly distinguishes international estimates from national figures.

---

## 6. Open owner checkpoint

- **Owner action 13 (open — non-blocking until M6 public release):** final owner confirmation that the descriptive use of `"FAOSTAT"` in the `"Build with FAOSTAT"` hub heading, shell navigation label, and recipe titles (paired with the non-endorsement banners above) is acceptable, or specification of an alternative title before public deployment (`docs/PROJECT_STATUS.md`, `D-12`, `D-130`).

---

## 7. M6-07 note: user documentation and screenshots (16 December 2026)

Checked: `README.md`, `README.fr.md`, `docs/user/GUIDE.md`, `docs/user/GUIDE.fr.md`, `CITATION.cff`, and the 15 images in `docs/screenshots/` (release `2026-12-agri-fs-climate-18`).

| Requirement (`BUILD_BRIEF.md` 1.2) | Result |
|---|---|
| R-BRAND-01 | Pass. AgriNexus is the name, FAOSTAT is in the subtitle and used descriptively, and both READMEs link to the official portal. Owner action 13 ("Build with FAOSTAT") stays open. |
| R-BRAND-02 | Pass. The app's disclaimer, naming the developer, is in both READMEs and both guides, word for word. |
| R-BRAND-03 | Pass. No logo, badge, or emblem in the docs or images. |
| R-BRAND-04 | Not changed by this task; owner action 13 stays open. |
| R-BRAND-05 | Pass in `README.md` (word for word) and `CITATION.cff`; `README.fr.md` gives a French rendering and the English original. The repository "About" text is an owner action. |
| R-BRAND-06 | Pass. The READMEs and guides state the three provenance labels and that derived and supplementary values are not FAOSTAT statistics. |
| R-BRAND-07 | Pass. No claim of use, adoption, or partnership; the docs say the site is not deployed and `-18` is not approved. |

Images: each was viewed before commit. No browser chrome, local path, host or account name, email address, notification, or personal information other than the credited developer's name. The capture script also fails if the page text holds the account name, host name, `localhost`, or a home path.

---

## 8. Note for PR 3: the FAOSTAT API section (21 December 2026)

New copy: `overview.api.*` in `src/i18n/messages/{en,fr}.ts` (rendered by `src/features/overview/ApiSection.tsx` on the Overview), and the "Get the data yourself: the FAOSTAT API" sections of `README.md` and `README.fr.md`. Checked against R-BRAND-01 to R-BRAND-07:

| Check | Result | Evidence |
|---|---|---|
| `R-BRAND-01` descriptive use of "FAOSTAT" only | Pass | "FAOSTAT API", "FAOSTAT API Developer Portal", and package names are descriptive. The product name stays AgriNexus. Owner action 13 is unchanged. |
| `R-BRAND-02` disclaimer visible next to the section | Pass | `disclaimer.text` renders inside the section (`data-testid="api-disclaimer"`) and quotes the same text in both READMEs; the persistent footer still shows both languages. `tests/unit/features/api-section.test.tsx`, `tests/e2e/smoke.spec.ts`. |
| `R-BRAND-03` no logo or FAO visual identity | Pass | The section is text, links, and two code blocks; no image, icon, or colour token was added beyond existing variables. |
| `R-BRAND-04` links to FAO kept separate and marked | Pass | Portal and Terms of Use links are `www.fao.org` (HTTP 200 for the English portal page and both Terms of Use pages on 21 December 2026); each carries the visible mark "(external site)" / "(site externe)". |
| `R-BRAND-05` no misrepresented third-party marks | Pass | The libraries are named as community projects that AgriNexus does not maintain or endorse. Link checks: PyPI HTTP 200; `github.com/berba-q/faostat-mcp` and `cran.r-project.org` could not be fetched from this environment (outside its network policy), so those two links are **unverified**. |
| `R-BRAND-06` provenance wording | Pass | The section says releases are built from FAOSTAT's bulk downloads and that the API is also used, with developer credentials, for the domain catalogue and code lists. It does not say that values come from the API: the element-code mapping is unverified, so no value is fetched through it yet. |
| `R-BRAND-07` no endorsement, adoption, or partnership | Pass | A unit test rejects "official", "partner", "powered by", "propulsé", "logo", e-mail addresses, and tokens in `overview.api.*` in both languages (the disclaimer itself, which says "not an official product", sits outside that key). |
| No real credential in examples | Pass | Examples hold `<YOUR_ACCOUNT_EMAIL>`, `<YOUR_PASSWORD>`, and `<YOUR_ACCESS_TOKEN>` only; tested. |
| Accessibility | Pass | Headings run h2 then h3; link text names its destination; code blocks are keyboard-focusable regions with labels; axe (WCAG 2.2 AA) passes in English and French at desktop and 360 px (`tests/e2e/smoke.spec.ts`). |
