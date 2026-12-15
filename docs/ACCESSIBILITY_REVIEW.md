# Accessibility review (R-UX-06, WCAG 2.2 AA target)

The manual review recorded at the M2 exit (M2-12, 11 December 2026). Automated checks run in every end-to-end test (axe-core on every page and state the specs reach, at 360 px and on desktop). This review covers what axe cannot judge.

## Method, and its limits

- **Build and data:** a production build of this branch, served with the M2 release `2026-12-agri-fs-6` (real FAOSTAT and UNICEF JME data), in Chromium 158 through Playwright.
- **Pages:** Overview; Agriculture with Burkina Faso selected; Food Security (PoU); Compare (Burkina Faso, Mali, and Niger on PoU); the Burkina Faso country profile; the agriculture map in low-bandwidth mode.
- **How:** a scripted walkthrough recorded what took focus on each Tab press (60 presses per page) and whether a focus indicator was drawn. It also listed landmarks, headings, live regions, unlabelled controls, and images without text; measured sideways overflow at 320 CSS px; applied the WCAG 1.4.12 text-spacing overrides; and drove the map with the keyboard. The reviewer then read the findings and the screenshots: desktop and 320 px for each page, forced colours, and text spacing.
- **Not done:** no screen reader (NVDA, JAWS, VoiceOver, or TalkBack) was used, no physical phone or tablet, no zoom in a desktop browser beyond the 320 px reflow width, and no testing with disabled readers. The walkthrough was scripted and read by the reviewer; nobody pressed the keys by hand. These remain open (see "Open items").

## Findings

| WCAG 2.2 criterion | What was checked | Result |
|---|---|---|
| 1.3.1 Info and relationships | Landmarks (`header`, `nav` "Modules", `main`, `footer`, a named `section` per part), one `h1` per page, then `h2` per section and `h3` per card; tables with `caption`, `th scope`; scrollable tables as named regions | pass on all six pages |
| 1.4.1 Use of colour | Map classes have a legend with values; no-data has a hatched fill; status shown as text and flags, never colour alone; comparison lines have a swatch and the area name | pass (as designed in M2-07 to M2-10; re-read on the screenshots) |
| 1.4.10 Reflow | Page width at 320 CSS px | **failed on four pages, fixed in this task.** A long option name widened a select, its flex label, or a fieldset's minimum width (Agriculture 505 px, Compare 551 px, Profile 432 px, Food Security 342 px with the SDG table). Selects and labels now stop at their container, fieldsets may shrink, and the SDG 2 table scrolls in its own region. All six pages measure 320 px. `tests/e2e/reflow.spec.ts` keeps this, and three of its pages fail without the fix |
| 1.4.11 Non-text contrast | Control borders and focus rings on the screenshots | pass on the screenshots. The validated palettes (M2-07, M2-09) cover map fills |
| 1.4.12 Text spacing | Line height 1.5, letter spacing 0.12 em, word spacing 0.16 em, paragraph spacing 2 em on the agriculture page | pass: no text clipped in buttons, labels, cells, legends, or summaries |
| 2.1.1 Keyboard | Every control reached by Tab; the simple map by arrow keys, Page Up/Down, Enter (selects the area and updates the link), and Escape | pass. Moving right then down and pressing Enter selected Iceland and set `#/agriculture/m49:352` |
| 2.1.2 No keyboard trap | Tab leaves the map, the slider, and the tables | pass |
| 2.4.1 Bypass blocks | "Skip to main content" is the first stop on every page | pass |
| 2.4.3 Focus order | Skip link, language, low-bandwidth switch, module links, then the page in reading order | pass |
| 2.4.6 Headings and labels | Headings name the indicator and the period ("Cereal production, 2024"); every input, select, and button has a name; no image without text | pass (0 unlabelled controls, 0 images without text on all pages) |
| 2.4.7 / 2.4.11 Focus visible, not obscured | Each of the 58 to 60 Tab stops per page drew an outline or a ring; no sticky header covers focus | pass |
| 2.5.8 Target size (minimum) | Controls at least 24 × 24 px | **one failure, fixed:** the compare module's "Add an area" select was about 16 px tall; it now has the shared 44 px control height. The radio buttons are the browser's 13 px, but each label is part of the target, which meets the spacing exception |
| 3.1.1 / 3.1.2 Language | `lang` follows the language switch; French pages read in French (e2e) | pass |
| 4.1.3 Status messages | Loading, held-years notes, and map focus are `role="status"`; busy sections set `aria-busy` | pass |
| Forced colours (Windows high contrast) | The agriculture page with `forced-colors: active` | controls, borders, and focus follow the system colours; map and legend fills keep their colours (Chromium keeps SVG fills), so the legend still matches the map |
| Reduced motion | `prefers-reduced-motion: reduce` | the interactive map jumps instead of flying; charts never animate. Nothing else moves |

## M5-10 update: Theme switch, dark mode, forced colours, period playback, and globe toggle (15 December 2026)

Checked on `fixture-0001` and local real release `2026-12-agri-fs-climate-16` in Playwright Chromium at desktop and 360 px viewports, in English and French, using `page.emulateMedia` for `colorScheme` (`light`, `dark`), `forcedColors: 'active'`, and `reducedMotion: 'reduce'`, plus computed WCAG 2.x luminance contrast verification across every light and dark UI and data token (`tests/e2e/theme-playback-globe.spec.ts`, `tests/e2e/real-release.spec.ts`, D-132).

### Verified contrast ratios (WCAG 2.2 AA: ≥ 4.5:1 normal text, ≥ 3.0:1 UI components and graphics)

| Pair | Foreground | Background / surface | Contrast ratio | Result |
|---|---|---|---|---|
| Light primary text on page / card | `#1b1f1d` | `#fbfbf8` / `#ffffff` | **16.07:1** / **16.66:1** | pass (AAA) |
| Light muted text on page / subtle header | `#4a524d` | `#fbfbf8` / `#f3f4f0` | **7.78:1** / **7.30:1** | pass (AAA) |
| Light link on page | `#0b5a7a` | `#fbfbf8` | **7.35:1** | pass (AAA) |
| Light strong UI border on page | `#6b736e` | `#fbfbf8` | **4.71:1** | pass (1.4.11 ≥ 3:1) |
| Dark primary text on page / card / subtle header | `#ecefea` | `#141816` / `#1b211e` / `#202723` | **15.44:1** / **14.11:1** / **13.16:1** | pass (AAA) |
| Dark muted text on page / card / subtle header | `#b8c0ba` | `#141816` / `#1b211e` / `#202723` | **9.63:1** / **8.80:1** / **8.20:1** | pass (AAA) |
| Dark link on page / card | `#8fd0ea` | `#141816` / `#1b211e` | **10.56:1** / **9.65:1** | pass (AAA) |
| Dark strong UI border on page / card | `#7d8781` | `#141816` / `#1b211e` | **4.82:1** / **4.41:1** | pass (1.4.11 ≥ 3:1) |
| Dark map hatch line on no-data land | `#a3aaa5` | `#262a28` | **6.13:1** | pass (missing/censored/disputed clear) |
| Dark map selected outline on surface | `#ecefea` | `#141816` | **15.44:1** | pass |
| Dark trade flow arc / selected arc on land | `#519ced` / `#cf7433` | `#262a28` | **5.07:1** / **4.29:1** | pass (1.4.11 ≥ 3:1) |
| Dark proportional symbol on symbol base | `#84b9f3` | `#525850` | **3.56:1** | pass (1.4.11 ≥ 3:1) |
| Dark ECharts trend line / scatter point on page | `#84b9f3` / `#5cc4ad` | `#141816` | **8.72:1** / **8.49:1** | pass |
| Dark ECharts tooltip text on tooltip surface | `#ecefea` | `#1b211e` | **14.11:1** | pass |

- **Map class ramps and no-data separation in dark mode:** sequential dark blue (`#0f4a96` to `#cce3fd`) and zero-centred diverging dark (`#f19a98`, `#b83535`, `#626764`, `#2370cd`, `#84b9f3`) retain the D-24 validated separation (ΔE ≥ 15 normal vision, ΔE ≥ 8 under colour-vision deficiency) against no-data grey (`#262a28`), with 45° reported/censored and 135° disputed hatches (`#a3aaa5`, 6.13:1) so missing or censored values never read as zero. During M5-10, missing `--surface`, `--border`, and `--accent` tokens referenced by Story cards, Value cards, Reproduce panels, and Build code blocks were defined for both light and dark themes, and dark ECharts tooltip tokens plus dark MapLibre zoom controls were added.

### M5-10 interaction and high-contrast checks

- **Theme switch (`P-SH-15`):** keyboard-operable (`Tab`, `Enter`, `Space`) three-way group (`System`, `Light`, `Dark` / `Système`, `Clair`, `Sombre`) with `aria-pressed`, visible 3 px focus outline verified by computed styles, persisted strictly in `localStorage`, applied pre-first-paint via `index.html`, excluded from share URLs, and axe-clean across Overview, Agriculture, Trade, and Profile at desktop and 360 px.
- **Forced colours (`@media (forced-colors: active)`):** verified on Overview, Agriculture, Trade, and Profile (fixtures and `-16`): system colours (`Canvas`, `CanvasText`, `LinkText`, `Highlight`, `HighlightText`, `ButtonBorder`), 3 px `Highlight` focus outlines, explicit `CanvasText` SVG borders/strokes, and monochrome-safe SVG `<pattern>` overlays per map class on both `SvgMap` and `Legend` (rendered only when forced colours is active) so map classes and legends remain distinguishable without colour alone.
- **Period playback (`P-SH-08`):** verified keyboard-only operation (`Enter`/`Space` on Previous, Play/Pause, Next) across native annual, multi-year, and meteorological periods; polite `aria-live="polite"` status announces the period once per step; `values-table` caption and rows stay synchronised with the map; pauses on user interaction, focus leaving the period bar, or tab hide; stops cleanly at the last period; under `prefers-reduced-motion: reduce`, auto-advance is disabled and step controls only are shown with an explanatory note.
- **Globe toggle (`P-SH-07`):** keyboard-operable `Flat` / `Globe` group on interactive maps, zero animated transition under `prefers-reduced-motion: reduce`, legend and boundary disclaimer unchanged, and disabled with an explanatory `aria-describedby` note on Trade bilateral flow maps.
- **Not done here:** no live screen-reader test (NVDA, JAWS, VoiceOver, or TalkBack), no physical mobile device test at 200 % text size, and no usability session with disabled readers; these remain tracked under "Open items" below.

## M5-11 update: Integrated-workflow keyboard path, French-interface audit, and acceptance-gate axe pass (15 December 2026)

Checked on `fixture-0001` and local real release `2026-12-agri-fs-climate-16` in Playwright Chromium across both `desktop` (1280 × 720) and `mobile-360` (360 × 800) projects (`tests/e2e/integrated-workflows.spec.ts`, `tests/e2e/faostat-showcase.spec.ts`, `docs/ACCEPTANCE_GATES.md`).

- **Keyboard-only cross-module workflow (`[IW-03]` / `[IW-03-REAL]`, WCAG 2.1.1 / 2.4.7):** traversed the Food Security → Trade → Production workflow for one country (`Burkina Faso` on fixtures, `Egypt` on `-16`) without pointer clicks, confirming focus lands visibly on the shell `Modules` navigation links and on the Trade commodity-thread button (`Production of Wheat`), activating each with `Enter` while preserving country, cereal (`15`), and release pin `r` with zero axe violations.
- **French-interface pass across every module (`[FS-06]`, WCAG 3.1.1 / `R-UX-07` / `P-SH-10`):** visited all nine modules (`overview`, `agriculture`, `food-security`, `trade`, `climate`, `compare`, `profile`, `catalogue`, `build`) plus `#/catalogue/examples` in French at both desktop and 360 px viewports with zero axe violations and zero untranslated English UI strings. Caught and fixed a hardcoded JSX colon in `CatalogueModule.tsx` (`groupByLabel`) and standardised all 1,253 keys in `src/i18n/messages/fr.ts` to use narrow no-break space (`\u202f`) before `: ; ? !` and inside `« »`.
- **Automated axe coverage across acceptance gates:** zero WCAG 2.2 AA violations across all pages reached by `integrated-workflows.spec.ts` (`[IW-01]` to `[IW-05]`) and `faostat-showcase.spec.ts` (`[FS-01]`, `[FS-02]`, `[FS-02-NO-TM]`, `[FS-04]`, `[FS-06]`) on fixtures and `-16`.
- **Not done here:** no live screen-reader pass (NVDA, JAWS, VoiceOver, or TalkBack), no physical mobile-device pass at 200 % text size, and no usability session with disabled readers; these remain tracked under "Open items" below.

## Open items

- A screen-reader pass (NVDA with Firefox, and VoiceOver on iOS) over the map, the slider, the comparison chart, and the profile. This is owner-assisted or for a later session with those tools. Target: before the M6 release candidate, and earlier if a reader reports a problem.
- A physical-phone pass at 200% text size.
- The interactive (MapLibre) map's keyboard support depends on MapLibre's own controls. The simple map is the keyboard path and is always offered beside it.

## Evidence

- Walkthrough script, findings, and screenshots: produced in this session's scratch space and not committed (screenshots of real data are large and change with each release). The findings above are transcribed from them.
- Regression: `tests/e2e/reflow.spec.ts` (320 px, six pages), and axe in every e2e spec (`tests/e2e/axe.ts`).
