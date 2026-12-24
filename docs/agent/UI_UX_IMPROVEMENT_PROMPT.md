# UI/UX improvement brief (packages UX-01 to UX-11)

Written 22 December 2026 from a review of the stylesheets, the shell, the palettes, `docs/ACCESSIBILITY_REVIEW.md`, and the screenshots of release `2026-12-agri-fs-climate-18`. The owner decided every open question on 22 December 2026 (D-146 to D-150; see "Owner decisions"). UX-01 is partly done (see "Status").

## Goal

Give AgriNexus a clear visual identity and a layout that puts data on the first screen, without changing any statistic, provenance field, or accessibility result. Colour gains four jobs, each with its own tokens: brand, theme identity, state, and data.

## Findings the work closes

| # | Area | Finding |
|---|---|---|
| 1 | Visual identity | Colour appears only on links and data; `--accent` equals `--link` (`src/app/app.css`). Nothing signals the current theme. |
| 2 | Header | Brand, language, theme, low-bandwidth, share, subtitle, nine nav links on two rows, and search take about 270 px before the page title at 1280 × 720. |
| 3 | Navigation | Nine wrapped text links; "Build with FAOSTAT" drops alone to a second row. |
| 4 | Home page | R-UX-01 asks for a map-first home; Overview has headline cards and the API section only. |
| 5 | Layout | One 60 rem column everywhere; map controls, keyboard help, exports, and legend stack under the map. R-UX-01 asks for responsive side panels. |
| 6 | Controls | Styled 44 px buttons beside browser-default buttons and selects. |
| 7 | Value cards | Five label–value rows at equal weight; status reads as body text. |
| 8 | Tables | A 180-row ranking renders whole, with no sticky header or filter. |
| 9 | States | Repeated withheld messages cite internal ids ("owner action 12, D-123"); no loading skeletons. |
| 10 | Notices | Info, warning, and error share one style. |
| 11 | Tokens | No spacing, radius, type, or elevation tokens; twelve font sizes, six between 0.8 and 0.9 rem. |
| 12 | Legend | About 200 px from the map it explains. |

## Standards

WCAG 2.2 AA (R-UX-06); WAI-ARIA Authoring Practices for disclosure navigation, menus, and dialogs; the W3C Design Tokens layering (primitive, semantic, component); the dataviz validator rules already used for D-24; the budgets in `docs/PERFORMANCE.md`; French typography (R-UX-07). The priority order in `CLAUDE.md` applies: statistical honesty and accessibility outrank polish.

## Colour system (approved, D-146)

Contrast ratios were computed with the WCAG 2.x formula on 22 December 2026. Light surfaces: page `#fbfbf8`, card `#ffffff`. Dark surfaces: page `#141816`, card `#1b211e`. UX-01 must recompute every pair in a unit test; these figures are the starting point, and the test is the evidence.

**Brand**

| Token | Light | Dark | Use | Contrast |
|---|---|---|---|---|
| `--brand` | `#1a5c38` | `#7fcf9f` | Header band, primary button, selected toggle | 7.70:1 on light page; 9.67:1 on dark page |
| `--on-brand` | `#ffffff` | `#141816` | Text and icons on brand | 7.98:1; 9.67:1 |
| `--brand-tint` | `#e6f0e9` | `#1c3326` | Active nav item, selected row, hover | ink on tint 14.29:1; 11.67:1 |
| `--link` | `#0b5a7a` | `#8fd0ea` | Links (unchanged) | 7.35:1; 10.56:1 |

**Theme identity** (rules, icons, nav markers, card top borders; never text, never alone)

| Theme | Light | Dark | Contrast on page |
|---|---|---|---|
| Agriculture | `#00826a` | `#00a888` | 4.60:1; 5.94:1 |
| Food security | `#9a6c00` | `#d28e05` | 4.48:1; 6.49:1 |
| Trade | `#1f6fd0` | `#338ced` | 4.77:1; 5.22:1 |
| Climate & Resources | `#c0447a` | `#e24d8b` | 4.66:1; 4.84:1 |

Overview, Compare, Country profile, Data catalogue, and Build with FAOSTAT use the brand green. These accents are slots of the comparison palette in `src/ui/compare.ts`. Validator result (`--pairs all`): normal vision passes (worst ΔE 16.4 light, 19.4 dark); colour-vision deficiency fails (green against rose under deuteranopia, ΔE 4.1 light, 0.4 dark). Three other four-hue sets failed both checks. So each accent always appears with the theme's icon and name (WCAG 1.4.1). The validator output is recorded in D-146.

**State** (text colour on tint; each message also has an icon and a word)

| Pair | Light | Dark | Contrast |
|---|---|---|---|
| info | `#0b5a7a` on `#e3f0f5` | `#8fd0ea` on `#12303b` | 6.54:1; 8.19:1 |
| success | `#1a6b3c` on `#e4f2e8` | `#86d19f` on `#15301f` | 5.65:1; 7.89:1 |
| warning | `#7a5200` on `#fdf3d7` | `#f0c35a` on `#3a2e0c` | 6.25:1; 8.03:1 |
| danger | `#a3271f` on `#fbe9e7` | `#f4a39b` on `#3d1a17` | 6.25:1; 7.77:1 |

Observation status (official, estimated, imputed, missing, censored) is a neutral outlined badge with its flag letters. It takes no state colour: an estimate is a kind of value.

**Data: unchanged (D-147).** Maps keep one blue ramp for every theme. The blue map ramp, the red–grey–blue diverging classes, the five comparison colours, the no-data grey and hatches, and the trade-flow pair stay exactly as in `src/geo/palette.ts` and `src/ui/compare.ts` (D-24, D-136).

**Additions to neutrals:** `--surface-raised`, `--shadow-1`, `--shadow-2` (removed under forced colours), and one `--focus` token (`#0b5a7a` light, `#8fd0ea` dark).

## Standing rules for every package

- Follow the session protocol in `CLAUDE.md`. One package per pull request, on a short-lived branch.
- Presentation only. No statistic, label, flag, period, unit, or source changes. No number is computed for display unless `src/core` already derives it from the release. Missing stays empty; censored strings stay verbatim.
- Keep every `data-testid`, landmark, heading level, live-region role, and URL parameter. Change a test only where the package changes the behaviour it checks, and say why in the commit.
- Shared components live in `src/ui`. Features never import from each other. `src/core` stays free of React and the browser.
- No new runtime dependency without an ADR. Icons are inline SVG drawn for this project. No icon font, CDN, web font, tracker, or runtime service.
- Every colour, space, radius, and font size comes from a token. Every new string lands in EN and FR in the same commit; size layouts on the French strings.
- Verify each visual change in light, dark, and forced-colours modes, at 1280 px and 360 px, in both languages, with `prefers-reduced-motion` honoured and print styles intact.
- No FAO or UN logos, and no FAO blue as the brand colour. Keep the bilingual independent-project disclaimer visible.
- Run `npm run typecheck`, `npm run lint`, the unit tests and e2e specs touched, `npm run build`, `npm run size`, and `npm run check:dist`. Report only what was run; record what was not and why.
- Owner checkpoints: deployment, branding beyond D-146 and D-148, changes to public URLs, and any departure from D-147 to D-150.

## Status (24 December 2026)

| Package | State | Evidence |
|---|---|---|
| UX-01 | **Done (PRs 95 and 96, 22 December 2026).** `src/ui/tokens.css` holds the approved colours (D-146) and the scales. Every `aria-pressed` toggle (language, theme, low-bandwidth, map switch, period, catalogue tabs, and the rest; not the stories tabs, which keep their outline cue) takes `--brand` and `--on-brand`, a check mark, and a heavier weight, and maps to Highlight and HighlightText under forced colours. Padding, margin, and gap on the 4 px scale use `--space-*`; the off-scale values left raw are an explicit allowlist in `tests/unit/ui/tokens.test.ts`. The pressed rule leaves out the selection links in tables (`.link-button`, UX-08) and puts no check mark on the playback toggle. Every focus ring is `--focus` (Highlight when forced), 3 px, offset 2 px; `--focus` against `--brand` is about 1:1, so no ring colour can reach 3:1 against both the page and a brand fill, and the 2 px offset keeps the ring on the page while an inner `--on-brand` ring (at least 3:1 against `--brand`, tested in both themes) marks focus on a pressed fill. `tokens.test.ts` has 116 tests. `--brand-tint` and the theme accents are defined and not yet applied (UX-04); there is no primary-button class yet (UX-02). | typecheck, lint, unit tests (949 passed), e2e on fixtures (450 passed, 146 skipped, no spec edited), build, size (175.9 KiB gzip), `check:dist`, `security_scan.py --dist` (0 findings); screenshots of 48 combinations reviewed, not committed |
| UX-02 | **Done (PR 97, 22 December 2026).** `src/ui` has Button (primary, secondary, quiet; optional `pressed` toggle that follows the UX-01 rule), Select, Menu (APG disclosure: `aria-expanded`, `aria-controls`, Escape closes and returns focus), Notice (info, success, warning, danger; inline icon and a visible word), StateMessage (empty, withheld, error), Badge (neutral outline), and Skeleton (`aria-hidden`, still under reduced motion), with icons drawn inline in `icons.tsx`. Styles are in `ui.css`, which the shell now imports, so the Share button is styled on every route. Pilots: Share button (Button); theme and series pickers (Select); food-balance disclosure (Menu); link and pin notices (Notice); `period-unavailable` and `change-unavailable` (StateMessage); the flags cell of the ranking table (Badge); the headline cards' loading state (Skeleton). | typecheck, lint, unit tests (972 passed; 23 new in `tests/unit/ui/components.test.tsx`), e2e on fixtures (450 passed, 146 skipped, no spec edited), build, size (178.2 KiB gzip against 175.9), `check:dist`, `security_scan.py --dist` |
| UX-03 | **Done (PR 98, 22 December 2026); the owner approved the wordmark on 22 December 2026.** The header is one row about 57 px tall (56 plus its border): the wordmark (`Wordmark.tsx`, a drawn "A" tile in `--brand` with "AgriNexus" as live text, linking to the Overview) over the subtitle, search, Share, and a Settings menu (the UX-02 Menu, with `closeOnOutside`) that shows the language ("Settings · EN", "Paramètres · FR") and holds language, theme, and low-bandwidth mode. It sticks from 56rem and scrolls away below it; `scroll-padding-top` keeps a focused control clear of it. Navigation: the nine labels, unchanged, in one row from 80rem and in a "Menu" disclosure below; the current page has `aria-current="page"`, `--brand-tint`, a 3 px bar, and bold. Print, forced colours, and reduced motion are handled. **Navigation fit is measured (D-151, owner option B):** the flat row shows when the nine items fit and the "Menu" disclosure otherwise (always under 48rem); French needs 1,197 px, English 985 px, so at 1024 px English is flat and French is the Menu. The wordmark is approved by the owner. | typecheck, lint, unit tests (987 passed; 15 new in `tests/unit/app-header.test.tsx` and `app-nav-fit.test.ts`), e2e on fixtures (489 passed, 146 skipped, 1 failure caused by rebuilding `dist/` mid-run, passes alone), new `tests/e2e/shell.spec.ts` (17 tests, 34 runs), build, size (180.0 KiB gzip against 178.2 on main), `check:dist`, `security_scan.py --dist` |
| UX-04 | **Done (PR 99, 22 December 2026).** `data-module` on `main`, the current nav item, and module cards; `--module-accent` resolves to the D-146 accent or `--brand`; accents appear only on the current nav marker, the page-title rule, the module icon, and card top borders, always beside the icon and name. Nine icons in `src/ui/icons/module.tsx`. D-152: the flat row shows the icon on the current item only (all nine would need EN 1,201 px and FR 1,413 px). Unit tests 1027 passed; e2e 500 passed, 146 skipped; size 180.8 KiB gzip against 180.0. | not run: screen reader, real release |
| UX-05 | **Done (PR 100, 23 December 2026).** 80 rem page column; map plus 22 rem panel from 64 rem (legend first, stacked below); `DownloadMenu` for CSV, JSON, SVG, and PNG; keyboard help as a disclosure; chart exports keep their width; exports byte-identical to main on the fixture release. | `layout.spec.ts`, `layout-css.test.ts`, `download-menu.test.tsx` |
| UX-06 | **Done (PR 101, 23 December 2026).** The Overview route is the map-first home: cereal production map for the latest period with at least 90 % of the best area count (D-153), the five headlines in the panel, four theme cards as links, the API section visible. Home layout shift 0.007 (1280 px) and 0.067 (360 px) against 0.81 and 0.90; cold time to map recorded in ADR 0008. | `home-period.test.ts`, `home.test.tsx`, `home.spec.ts` |
| UX-07 | **Done (PR 102, 23 December 2026).** The value and its unit lead on one line; the period and a neutral status badge with the flag letters share the next; a short source line ("FAO QCL, edition 2025-12-31") closes the card; area, full source, release, licence, citation, and the flag meanings sit in a native `<details>` that opens for print. Flag letters have an accessible expansion from the glossary dictionary, EN and FR. The change indicator is built (core `changeBetween`, same-series, earlier period of the same kind, numbers on both sides) and shown only when a caller passes a comparable earlier observation; no card does yet, so none shows one (see PROJECT_STATUS). D-154 (owner): three headlines in full, two in a "More headlines (2)" disclosure that print opens. Home panel at 1280 × 720 on `-21`: 1,350 px against 2,559 px on main; the target (map column + one card = 944 px) is not reached. | `value-card.test.tsx`, `value-card.spec.ts`, `home.test.tsx`, `profile`, `smoke`, `attribution` |
| UX-08 | **Done (PR 103, 24 December 2026).** Every `.table-scroll` table has a sticky header inside its scroll region (36 rem or 75 vh at most), a zebra tint (`--zebra`), tabular numerals, and a selected-row tint with a bar and bold name. The area ranking table, the change table, and the trade partners table have a filter by name (case and accent insensitive, the site search's normaliser), a polite "Showing N of M rows" line, and a note that downloads hold every row; the ranking and change tables show 25 rows with "Show all N rows". Ranks come from the full table, so a filtered row keeps its rank. The ranking and partner tables draw a neutral proportional bar scaled to the full table's maximum, and none when any value is negative or units are mixed. Downloads are byte-identical to main's. | `tables.spec.ts`, `table-tools.test.tsx`, `bars.test.ts`, `tokens.test.ts` |
| UX-09 | **Done (PR 104, 24 December 2026).** Every standalone state message is a `StateMessage` of the right kind (withheld, empty, or error); the four withheld parts of the trade partner section are one message that names each part, says why in plain words, and links to the catalogue's TM domain. No reader-facing EN or FR string names an owner action, a decision, a licence-register row, or a requirement id (`reader-copy.test.ts`, empty allowlist). Skeletons are sized to the map, trend canvas, legend, area card, table, and value card they stand in for, with one status message per loading region. Layout shift on `-21` (median of three): Agriculture **0.001 at 1280 px and 0.006 at 360 px** (main: 0.160 and 0.439); home 0.042 and 0.067, unchanged. | `states.test.tsx`, `reader-copy.test.ts`, `states.spec.ts`, `docs/reports/UX-09.md` |
| UX-10 | **Done (PR 105, 24 December 2026).** Below 48 rem the series, show, scale, and map-mode filters open in a bottom sheet (native modal `<dialog>`) from a "Filters (n)" button; from 48 rem nothing changes. The Compare chart draws end-of-line labels for one to four areas (none for five) and its tooltip lists every area at the hovered period with value, unit, flag, status, and "No data" for a gap. | `filter-sheet.spec.ts`, `chart-labels.spec.ts`, `filters.test.ts`, `chart-labels.test.ts` |
| UX-10b | **Done (PR 106, 24 December 2026).** The real-release suite passes on `-21` (102 passed, 14 skipped, 0 failed, three full runs): nine specs reached rows the way a reader does not (rows past the first 25, the closed "More headlines", the Settings menu) or measured axe at a scroll position that cut a control off. Every `summary` has a 24 px minimum. No app behaviour changed. | `summary-targets.spec.ts`, `real-release.spec.ts`, `integrated-workflows.spec.ts` |
| UX-11 | **Done (PR 107, 24 December 2026).** The manual review script re-run: machine-checkable steps automated, every step that needs a person marked "not run: needs a person" (owner action 15 stays open); the contrast table (46 pairs, both themes) with `tokens.test.ts` as its source; 19 screenshots of `-21`; both user guides, both READMEs, `FEATURE_PARITY`, and `BRANDING_REVIEW` (wordmark, palette, no FAO or UN marks); the API section's repeated disclaimer removed; performance re-measured (all four budgets pass); `a11y-m6.spec.ts:198` off the watch list. The interface changes are not live: the site still serves the build of 21 December 2026 until the owner redeploys. | `manual-script-automated.spec.ts`, `docs-screenshots.test.ts`, `branding-marks.test.ts`, `tokens.test.ts` |

**Left for later packages:** `--brand-tint` and the theme accents on navigation, page titles, and cards (UX-04); moving every remaining hand-styled button, select, notice, and message to the shared components (UX-09 and the other later packages).

## Work packages

Order: UX-01 and UX-02 first (Phase A). Then UX-03 before UX-04, and UX-05 before UX-06 (Phase B). UX-07 to UX-10 are independent (Phase C); UX-11 is last.

### UX-01 Tokens and colour foundation

- **Files:** new `src/ui/tokens.css` (primitive, semantic, component layers); `src/app/app.css`; every feature stylesheet; the pre-paint theme script in `index.html`.
- **Scales:** 4 px spacing; radii 4, 8, and full; type 0.8125, 0.875, 1, 1.25, 1.5, 2 rem; two shadows.
- **Tests:** new `tests/unit/ui/tokens.test.ts` that parses the tokens and asserts WCAG contrast for every text (4.5:1), non-text (3:1), and state pair in both themes.
- **Done when:** no raw hex, px font size, or ad hoc radius remains outside `tokens.css` and print rules; the contrast test passes; the e2e suite is green without edits.

### UX-02 Shared components

- **Components:** Button (primary, secondary, quiet), Select, Menu (disclosure), Notice (info, success, warning, danger), StateMessage (empty, withheld, error), Badge, Skeleton.
- **Files:** `src/ui/`, `src/ui/ui.css`, `src/ui/index.ts`.
- **Tests:** Testing Library per component: accessible name, role, keyboard operation, `aria-pressed` or `aria-expanded`, 44 px target.
- **Done when:** each component is exported and used in one pilot place.

### UX-03 App shell and navigation

- **Files:** `src/app/App.tsx`, `src/app/app.css`, `src/app/UniversalSearch.tsx`, `src/i18n/messages`.
- **Change:** a sticky one-row header about 56 px tall: the self-drawn wordmark (D-148) and subtitle, search, Share, and a Settings menu holding language, theme, and low-bandwidth mode. Nine flat nav items in one row with icon and label on desktop, no "Tools" group (D-149); a labelled "Menu" disclosure under 48 rem, same items, same order.
- **Tests:** `smoke`, `reflow`, `theme-playback-globe`, `a11y-m6`, `integrated-workflows`, `lite`; a new assertion that the `h1` top is at most 150 px at 1280 × 720; focus is never hidden under the sticky header (`scroll-padding-top`, WCAG 2.4.11).
- **Done when:** the wordmark passes the `R-BRAND-03` check in `docs/BRANDING_REVIEW.md` section 4; the skip link still leads; focus order is skip link, brand, search, share, settings, navigation, page.

### UX-04 Theme identity

- **Files:** `src/app/App.tsx` (a `data-module` attribute on `main`), `tokens.css`, new `src/ui/icons/`.
- **Tests:** a unit test that each module resolves to its accent or to brand; axe on all nine pages in both themes.
- **Done when:** the nav marker, page-title rule, icon, and card top border take the accent, and every accent sits beside its icon and name.

### UX-05 Page layout and map panel

- **Files:** `src/ui/indicator/IndicatorView.tsx`, `indicator.css`, `src/geo/Legend.tsx`, `geo.css`, `src/ui/ImageExportButtons.tsx`.
- **Change:** content width 80 rem. Above 64 rem, two columns: map and a 22 rem panel with indicator, period, legend, and the selected-area card. Below 64 rem the panel stacks under the map, legend first. Keyboard help moves into a disclosure. CSV, SVG, and PNG join one Download menu.
- **Tests:** `agriculture`, `food-security`, `climate`, `trade`, `split-maps`, `share-reproduce-export`, `reflow`.
- **Done when:** the legend is adjacent to the map at every width and exports still carry caption, source, and release.

### UX-06 Map-first home

- **Files:** `src/features/overview/OverviewModule.tsx`, `headlines.ts`, the shared map from `src/geo`.
- **Change (D-150):** the map-first home replaces Overview as the landing route, keeping `#/`. The default cereal-production map (latest year with good coverage, from the release's own index) on the first screen; the five World headlines in the panel; four guided-discovery cards, one per theme.
- **Tests:** `smoke`, `lite`, `real-release`; `npm run perf` on a real release, cold and warm, mid-tier profile.
- **Done when:** low-bandwidth mode shows the SVG map; budgets hold, or an ADR records the miss.

### UX-07 Value cards and status badges

- **Files:** `src/ui/ValueCard.tsx`, `src/features/profile`, `src/features/overview`.
- **Change:** value and unit lead; period and status badge on one line; a short source line with full provenance in a disclosure. A change indicator appears only where the release holds a comparable earlier period.
- **Tests:** `profile`, `smoke`, `attribution`; a unit test that a card without a comparable earlier period shows no indicator.
- **Done when:** exports and the printed brief still carry every provenance field.

### UX-08 Tables

- **Change:** sticky header, tabular numerals, zebra tint, 25 rows with "Show all", a filter-by-name field, an inline proportional bar in ranking tables, `aria-sort` kept.
- **Tests:** `trade`, `compare`, `catalogue`; unit tests for filter and "Show all".
- **Done when:** the CSV export is unaffected by the on-screen filter unless the reader chooses otherwise, and the caption says which.

### UX-09 Empty, withheld, loading, and error states

- **Change:** adopt StateMessage everywhere; merge several withheld parts of one section into one message; remove internal ids from reader copy and link to the licence page; add skeletons sized to maps, charts, and cards.
- **Tests:** `trade`, `catalogue`, `release`, `security`; CLS from `npm run perf`.

### UX-10 Mobile filter sheet and chart labels

- **Files:** `src/ui/indicator`, `src/ui/TrendChartView.tsx`, `CompareChartView.tsx`, `ScatterChartView.tsx`.
- **Change:** under 48 rem, filters open in a bottom sheet from a "Filters" button that states the active count (dialog pattern, focus trapped, Escape closes). Charts gain end-of-line labels for up to four series and a tooltip listing every series.
- **Tests:** `compare`, `reflow`, `stories` at 360 px.

### UX-11 Evidence and documentation

- Re-run `docs/a11y/MANUAL_REVIEW_SCRIPT.md` and update `docs/ACCESSIBILITY_REVIEW.md` with the new contrast table.
- Regenerate `docs/screenshots/` with `npm run screenshots` on a real release build.
- Update `docs/user/`, `docs/FEATURE_PARITY.md`, `docs/BRANDING_REVIEW.md`, and close out `docs/PROJECT_STATUS.md`.

## Out of scope

New statistics or composite scores; changes to the validated data palettes; third-party fonts or services; anything that suggests FAO or UN endorsement.

## Owner decisions (decided 22 December 2026)

| Question | Decision | Record |
|---|---|---|
| Brand green and the four theme accents | Approved as proposed | D-146; `docs/BRANDING_REVIEW.md` section 4 |
| One blue map ramp or a ramp per theme | Keep one blue ramp for every theme | D-147 |
| Wordmark or plain text | Simple self-drawn wordmark approved (unlike FAO and UN emblems) | D-148 |
| Flat or grouped navigation | Nine flat items on desktop | D-149 |
| Map-first home as landing route | Confirmed; headlines move into its panel | D-150 |

## Session prompt

```
Read CLAUDE.md, docs/PROJECT_STATUS.md, and docs/agent/UI_UX_IMPROVEMENT_PROMPT.md.
Implement the next open package (finish UX-01 first; see "Status"), and only that package.
State your plan with files, tests, and acceptance criteria before editing.
Keep data, provenance, test ids, landmarks, and URL state unchanged.
Verify in light, dark, and forced colours, at 1280 px and 360 px, in EN and FR.
Run the listed checks, record what ran and what did not, update the status file,
then open one pull request for the package and stop.
```
