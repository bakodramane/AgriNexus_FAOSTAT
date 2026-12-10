# M0 audit: one-page summary of surprises

10 December 2026. Sources: the four audit notes in this folder, written by read-only audits of the upstreams at pinned SHAs (see `docs/UPSTREAM_AUDIT.md`). **V** = verified in code or by a command run here; **A** = assumed (upstream docs or inference).

## Contradictions with BUILD_BRIEF section 2

| # | Brief says | Audit found | Consequence |
|---|---|---|---|
| 1 | AgriWorld: 1,730,311 facts, 180 series | 39 of the 180 series and 361,876 of the observations are *derived* by AgriWorld (shares, per capita, balances) (V) | Report source and derived counts separately (R-BRAND-06). Do not quote upstream headline counts |
| 2 | Zero Hunger: 53,013 facts | Includes 3,931 censored and 7,107 missing or suppressed rows; 41,975 numeric (V) | Same as above |
| 3 | Zero Hunger: ~17 MB of versioned releases | Three byte-identical copies of ~5.4 MB (V) | Real payload is small |
| 4 | AgriClimate: ~16 MB in `frontend/public` | Two full releases (7.4 MB current, 7.0 MB previous) plus a 744 KB TopoJSON (V) | As above |
| 5 | Pipelines: AgriWorld polars + DuckDB; Zero Hunger pandas + httpx + jsonschema | AgriWorld uses polars + shapely only (DuckDB, pyarrow unused); Zero Hunger uses pandas + pyarrow (httpx, jsonschema unused); Food Trade Navigator uses only the standard library; AgriClimate uses DuckDB + pyarrow, no polars (V) | All four pipelines need rewriting into one polars/DuckDB pipeline. Port the logic and tests, not the code structure |
| 6 | Zero Hunger and AgriClimate use react-i18next / Zustand | Zero Hunger has neither; AgriClimate has Zustand but a custom string table (V) | i18n is a fresh build; migrate strings |
| 7 | Each upstream has `.github/AGENTS.md`, `docs/METHODOLOGY.md`, screenshots | Food Trade Navigator has lower-case `methodology.md`, `data-dictionary.md`, and no screenshots; Zero Hunger's AGENTS.md cites a missing `tests/fixtures/` (V) | Minor |
| 8 | Source host list | Missing `data.chc.ucsb.edu`, `ndownloader.figshare.com`, `s3-eu-west-1.amazonaws.com` (CHIRPS, CROPGRIDS) (V) | Only needed after rights clearance (M4+) |
| 9 | AgriWorld's "Trade and food balances" theme | Uses trade totals (TCL) and food-security indicators only; no FBS, no bilateral data (V) | All bilateral, mirror, and HHI logic comes from Food Trade Navigator |

## Reproducibility gap across all four

No upstream can rebuild its published data from what it keeps: AgriWorld has no pinned data release at its SHA; Food Trade Navigator pins hashes but keeps no copy of the raw archives; Zero Hunger's raw and processed data are git-ignored; AgriClimate commits only derived outputs (V). Upstream golden values are therefore tied to source vintages that FAO may already have replaced. ADR 0002 (raw archives kept as release assets) addresses this for AgriNexus.

## Data-rights blockers and review items

| Dataset | Status proposed | Why |
|---|---|---|
| FAOSTAT detailed trade matrix (TM) | `pending` (owner checkpoint) | FAO catalogue points to UNSD and Eurostat terms; upstream left it unresolved (V, docs) |
| CHIRPS v3, FAO Crop Calendar | `pending` (owner checkpoint) | Upstream's own config says `licence: unverified` (V) |
| CROPGRIDS v1.08 | `pending` | CC BY 4.0 claimed in config, not checked against figshare (A) |
| JME (UNICEF/WHO/World Bank) | `pending` | Joint product; no evidence link upstream (V) |
| FAOSTAT OA (UN WPP), OEA (ILO), CAHD (World Bank ICP) | `pending` | Third-party estimates republished by FAO (A) |
| IPC/CH | `restricted` | Token and approval required; no data redistributed (V) |
| FAOSTAT core domains | `pending` until the FAO terms page is read | Three upstreams record CC BY 4.0; Zero Hunger records CC BY-NC-SA 3.0 IGO (V). The terms page is unreachable from this environment |
| Natural Earth | `cleared` after evidence link recorded | Public domain (A) |

**Risk outside this repository:** AgriClimate's README says its live site includes the unverified CHIRPS and Crop Calendar series, while its STATUS doc says "not published" (V, both texts). The owner may wish to check the live site. AgriNexus will not touch upstreams.

## Statistical defects found upstream (fixed when porting, with tests)

- Zero Hunger labels all intervals "95% CI", including JME model uncertainty (R-STAT-01); `jme_stunting_u5_millions` actually comes from FAOSTAT FS 210250; wasting periods mix years and months (102 period ids, 6 countries in the "latest" map); the SDG tracker silently falls back to the first period when the baseline is absent; annual Food CPI is a derived mean of monthly values.
- Food Trade Navigator never states the HHI scale in the UI (0–1), shows no "unallocated = official total − known partners" figure, and does not filter reporter = partner rows (R-STAT-02).
- AgriWorld carries no uncertainty bounds, maps flag `T` to "unflagged", and has no source release in observation identity (R-DATA-06).
- AgriClimate allows comparison maps on different baselines or emission scopes with only a note (R-STAT-03); no outlier check (Azerbaijan 2024 millet yield 69.36 t/ha, flag E, passes).

## Proposed exclusions and deferrals

| Feature | Upstream | Proposal |
|---|---|---|
| Streamlit dashboard | Food Trade Navigator | Exclude (brief) |
| Scenario Lab | Zero Hunger | Defer to P1, labelled hypothetical |
| IPC/CH observatory beyond status and links | Zero Hunger | Defer; status and links only in P0 |
| National observatory toolkits and adapters | Zero Hunger, AgriWorld, Food Trade Navigator, AgriClimate | Defer to R-PACK (M7) |
| CHIRPS precipitation, SPI, crop-season rainfall | AgriClimate | Quarantine until rights cleared |
| MODIS land cover (LC) | AgriClimate | P1, labelled experimental |
| Bar races, animation, video export | Food Trade Navigator | P1 (brief) |
| Decorative hex "atlas texture" | AgriWorld | Exclude (visual only) |
| `mapshaper` dev dependency | AgriWorld | Exclude; simplify geometry in Python (critical `cross-spawn` advisory) |

## Environment facts

- All four upstream test suites run here. Failures: one Zero Hunger pytest that needs a git-ignored parquet (also skipped in its CI). Not run: tests needing real FAO data (AgriWorld 54 Python and 19 e2e; Food Trade Navigator 10 e2e).
- This sandbox blocks every source host (FAO, UNICEF, Natural Earth, IPC, figshare) and `docs.github.com`. M1's real vertical slice needs `bulks-faostat.fao.org`; the terms check needs `www.fao.org`.
- Sandbox has Node 22.23 and Python 3.13; `uv` provides 3.12. All upstream suites pass on Node 22.
