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

## M6-04 review: automated and agent checks (16 December 2026)

**This is not a WCAG 2.2 AA pass.** The screen-reader and physical-phone parts are pending the owner (owner action 15, "Manual results" below).

- **Build and data:** a production build of this branch with `fixture-0001`, and locally with the M6 candidate `2026-12-agri-fs-climate-18`, in Playwright Chromium on the desktop (1280 × 720) and 360 px projects, in English and French.
- **Specs:** `tests/e2e/a11y-m6.spec.ts` (every module and catalogue section), with `axe.ts` in every spec, `[IW-03]`, `[FS-06]`, `agriculture.spec.ts`, `theme-playback-globe.spec.ts`, and `reflow.spec.ts`.
- **Methods:** **Auto** is a Playwright or axe assertion; **Tree** is read from the DOM and accessibility attributes by the agent or a test; **Computed** is a contrast calculation from the palette files; **Manual** is pending the owner.

| Criterion | What was checked | Method | Result |
|---|---|---|---|
| 1.1.1 Non-text content | Maps and charts are hidden from assistive technology and have a table and status text | Tree | pass; Manual pending |
| 1.3.1 Info and relationships | One `h1`, no skipped heading level, `main`, header, and footer, tables named with `th scope` | Auto, Tree | pass |
| 1.4.1 Use of colour | Legends with values, hatching for no number, status as text; comparison lines named in the legend and table | Tree, screenshots | pass |
| 1.4.3 Contrast (text) | axe on every module, light theme; theme spec for dark | Auto | pass |
| 1.4.4 Resize text | Root font size 200%: no sideways scroll, no clipped text | Auto | pass; Manual pending (phone) |
| 1.4.10 Reflow | 320 CSS px (400% of 1280): the page does not scroll sideways; maps and tables scroll in their own boxes | Auto | pass |
| 1.4.11 Non-text contrast | Comparison lines, selected and focused outlines, focus rings, hatches | Computed, screenshots | **fixed** (lines, selected outline); one exception below |
| 1.4.12 Text spacing | The four overrides at 360 px: no sideways scroll, no clipped text | Auto | pass |
| 1.4.13 Content on hover | Map and chart tooltips dismiss with Escape | Auto | **fixed** |
| 2.1.1 Keyboard | Every stop reached by Tab; maps by arrows, Page Up/Down, Enter, Escape; `[IW-03]` workflow | Auto | **fixed** (stand-in map); Manual pending |
| 2.1.2 No keyboard trap | Tab goes through every module and leaves the page | Auto | pass |
| 2.1.4 Character key shortcuts | `+` and `-` act only when the map has focus | Tree | pass |
| 2.2.2 Pause, stop, hide | Playback never starts by itself; it pauses on request | Auto | pass |
| 2.4.1 Bypass blocks | Skip link is the first stop and moves focus to the heading | Auto | pass |
| 2.4.2 Page titled | Title names the module | Tree | pass |
| 2.4.3 Focus order | Focus moves to the heading on a module change and on an indicator page | Auto | **fixed** (indicator page) |
| 2.4.7, 2.4.11 Focus visible and not obscured | Every Tab stop draws a ring or outline and nothing covers it (there is no sticky header) | Auto | pass |
| 2.5.1 Pointer gestures | Pinch zoom also has zoom buttons | Tree | pass; Manual pending (phone) |
| 2.5.7 Dragging | The period slider has Previous and Next; the map can be moved with buttons | Auto | **fixed** (map); Manual pending (phone) |
| 2.5.8 Target size | Every control is at least 24 × 24 px or meets the spacing or inline exception | Auto | pass, no other exception |
| 3.1.1, 3.1.2 Language | `lang` follows the language switch; French pages checked | Auto | pass; Manual pending (voice) |
| 3.3.2 Labels | Controls have names (axe) | Auto | pass |
| 4.1.2 Name, role, value | axe on every module | Auto | pass |
| 4.1.3 Status messages | Map focus, playback, search, loading, errors, and the catalogue's result count | Tree, Auto | **fixed** (result count); Manual pending |
| Reduced motion (R-UX-06) | No running animation or autoplay | Auto | pass |
| Forced colours (R-UX-06) | Screenshots of Agriculture, Compare, and Catalogue (not committed) | screenshots | **fixed** (map zoom icons) |

Not checked: 1.3.2 to 1.3.5, 2.4.4 to 2.4.6 beyond what axe covers (M2 review above), 2.5.2 to 2.5.4, and 3.2.x.

### Fixes in this task

1. **Stand-in map (2.1.1, 2.4.3).** The simple map stands in while the interactive map's code loads. It was replaced even while in use, losing focus, the focused area, and its announcement. It now stays until focus leaves it.
2. **Comparison lines (1.4.11).** Four of the five light colours were under 3:1 (lowest 1.98:1). The new ones pass every check of the dataviz palette validator.
3. **Selected area (1.4.11).** Its single outline was as low as 1.13:1 against a fill; it now has a halo of the surface colour.
4. **Forced colours.** The interactive map's zoom icons were nearly invisible.
5. **Moving the map (2.5.7).** Added four buttons.
6. **Tooltips (1.4.13).** Escape now dismisses them.
7. **Indicator pages (2.4.3).** Focus moved to the top of the document; it now goes to the heading.
8. **Catalogue filters (4.1.3).** The number of matching entries is announced.

### Exception

- **Neighbouring map classes (1.4.11, D-136).** Adjacent fills of the five-class ramps are 1.01:1 to 2.73:1 apart; five classes cannot all be 3:1 from their neighbours. Areas are separated by borders, the legend gives each range, and the table below the map gives every value. The "No data" grey is 1.12:1 (light) and 1.23:1 (dark) against the page.

## UX-11 review: the manual script re-run, and the contrast table (24 December 2026)

**This is not a WCAG 2.2 AA pass.** Every step that needs a person (a real screen reader, a real phone, reading order by ear, cognitive load) is marked **not run: needs a person**. They stay under owner action 15, "Manual results" below. Nothing in this section records a screen-reader or phone step as passed.

### Method

- **What ran:** the steps of [`docs/a11y/MANUAL_REVIEW_SCRIPT.md`](a11y/MANUAL_REVIEW_SCRIPT.md) that a machine can check, as Playwright assertions on the accessibility attributes and the DOM, in Chromium on the desktop (1280 px) and 360 px projects: `tests/e2e/manual-script-automated.spec.ts` (new), `tests/e2e/a11y-m6.spec.ts`, `tests/e2e/reflow.spec.ts`, `tests/e2e/theme-playback-globe.spec.ts`, and `tests/e2e/summary-targets.spec.ts` (new). They ran on the fixture release in CI and on the local real release `2026-12-faostat-ne-21` (counts in `docs/PROJECT_STATUS.md`, "UX-11").
- **What this proves:** names, roles, states, focus movement, structure, sizes, reflow, and colours are as written. It does not prove that a screen reader says the right thing, in the right order, in the right voice.
- **Labels:** **Automated** is a Playwright or axe assertion. **Not run: needs a person** is a step that a person must do.

### The script, step by step

| Step | What the step asks | Automated | Not run: needs a person |
|---|---|---|---|
| A1 | Landmarks, one level 1 heading, headings in order | Banner, main, footer, a navigation, one `h1`, no skipped level (`manual-script-automated` A1) | What NVDA says for landmarks and the headings list |
| A2 | Skip link | First Tab stop is "Skip to main content"; Enter moves focus into `main` (`manual-script-automated` A2) | What is read after the jump |
| A3 | A module change announces the new heading | Focus moves to the page heading (`a11y-m6`, "focus moves to the page heading when the module changes") | The announcement itself |
| A4 | Table caption, column and row names | Caption with a period, column headers `scope="col"`, a row header per row (`manual-script-automated` A4) | Ctrl+Alt+arrow reading |
| A5 | Simple map by keyboard | Arrow keys, Page Up and Down, Enter, Escape (`a11y-m6`, keyboard only; map tests) | The spoken area names and values |
| A6 | Period slider says the year | `aria-valuetext` is the year, not an index; the caption follows (`manual-script-automated` A6) | The spoken year |
| A7 | Playback: once per step, never by itself | Play is not pressed on arrival; the status region is polite (`manual-script-automated` A7; `theme-playback-globe`, playback) | How often it is spoken |
| A8, A9 | Compare: control names, remove buttons, chart table | Each pick has a named Remove button; the chart is `aria-hidden`; its table has rows (`manual-script-automated` A8, A9) | Reading by ear |
| A10 | Country profile reads clearly | Headings and names (`a11y-m6`, profile) | Reading order and sense of each card by ear |
| A11 | French voice | `lang` follows the switch (`a11y-m6`, French) | The French voice (NVDA "automatic language switching") |
| A12 | Catalogue filter count | The count is a `role="status"` region and reads 0 for `zzzz` (`manual-script-automated` A12) | The announcement |
| A13, A14 | Error then Retry | The alert shows with a Retry button, and Retry recovers (`manual-script-automated`, by aborting the request in the browser rather than renaming the file) | The alert's announcement |
| B1 to B4 | VoiceOver | B1 only as an accessible-name check on five modules (`manual-script-automated` B1) | **All of B1 to B4:** no iPhone or Mac, no VoiceOver |
| C1 | Nothing cut off at 200 % text on a phone | 320 px reflow, 200 % root text, and text spacing (`a11y-m6`, `reflow`) | A real phone at the largest system text size |
| C2 | Tap a country | | **Needs a device** (touch) |
| C3 | Period buttons with one finger | Previous and Next work by keyboard | One-finger use on a phone |
| C4 | Table scrolls, not the page | The page does not scroll sideways at 320 px (`reflow`) | Touch scrolling |
| C5 | Download on a phone | CSV downloads in the export specs | A phone's file handling |
| C6 | Zoom buttons and pinch | The map has buttons that move it (`a11y-m6`, 2.5.7) | Pinch on a touch screen |
| Zoom, forced colours, reduced motion | The script has no step for these | Reflow and text zoom, forced colours with visible focus (`theme-playback-globe`), reduced motion (`a11y-m6`), and every summary at least 24 px at 1280 and 360 px (`summary-targets`) | Windows High Contrast on a real machine |

The cognitive-load and reading-order judgements in the brief have no automated stand-in and were not attempted.

### Contrast table (both themes)

Source: `tests/unit/ui/tokens.test.ts`, "design tokens: contrast". The test computes each ratio from `src/ui/tokens.css` (WCAG 2.x relative luminance), requires at least the "Needed" figure in both themes, and also checks that **this table lists every pair with its ratio**. If a token changes, that test fails until the table is updated. Text pairs need 4.5:1; focus rings, borders, and theme accents need 3:1 (WCAG 1.4.11).

| Foreground | Background | Light | Dark | Needed |
|---|---|---|---|---|
| `--fg` | `--bg` | **16.07:1** (`#1b1f1d` on `#fbfbf8`) | **15.44:1** (`#ecefea` on `#141816`) | 4.5:1 |
| `--fg` | `--surface` | **16.66:1** (`#1b1f1d` on `#ffffff`) | **14.11:1** (`#ecefea` on `#1b211e`) | 4.5:1 |
| `--fg` | `--surface-subtle` | **15.08:1** (`#1b1f1d` on `#f3f4f0`) | **13.16:1** (`#ecefea` on `#202723`) | 4.5:1 |
| `--fg` | `--surface-raised` | **16.66:1** (`#1b1f1d` on `#ffffff`) | **13.16:1** (`#ecefea` on `#202723`) | 4.5:1 |
| `--muted` | `--bg` | **7.78:1** (`#4a524d` on `#fbfbf8`) | **9.63:1** (`#b8c0ba` on `#141816`) | 4.5:1 |
| `--muted` | `--surface` | **8.06:1** (`#4a524d` on `#ffffff`) | **8.80:1** (`#b8c0ba` on `#1b211e`) | 4.5:1 |
| `--muted` | `--surface-subtle` | **7.30:1** (`#4a524d` on `#f3f4f0`) | **8.20:1** (`#b8c0ba` on `#202723`) | 4.5:1 |
| `--link` | `--bg` | **7.35:1** (`#0b5a7a` on `#fbfbf8`) | **10.56:1** (`#8fd0ea` on `#141816`) | 4.5:1 |
| `--link` | `--surface` | **7.61:1** (`#0b5a7a` on `#ffffff`) | **9.65:1** (`#8fd0ea` on `#1b211e`) | 4.5:1 |
| `--fg` | `--zebra` | **15.76:1** (`#1b1f1d` on `#f8f9f5`) | **13.49:1** (`#ecefea` on `#1e2521`) | 4.5:1 |
| `--muted` | `--zebra` | **7.62:1** (`#4a524d` on `#f8f9f5`) | **8.41:1** (`#b8c0ba` on `#1e2521`) | 4.5:1 |
| `--link` | `--zebra` | **7.20:1** (`#0b5a7a` on `#f8f9f5`) | **9.23:1** (`#8fd0ea` on `#1e2521`) | 4.5:1 |
| `--link` | `--surface-subtle` | **6.89:1** (`#0b5a7a` on `#f3f4f0`) | **9.00:1** (`#8fd0ea` on `#202723`) | 4.5:1 |
| `--link` | `--brand-tint` | **6.53:1** (`#0b5a7a` on `#e6f0e9`) | **7.98:1** (`#8fd0ea` on `#1c3326`) | 4.5:1 |
| `--muted` | `--brand-tint` | **6.91:1** (`#4a524d` on `#e6f0e9`) | **7.28:1** (`#b8c0ba` on `#1c3326`) | 4.5:1 |
| `--focus` | `--bg` | **7.35:1** (`#0b5a7a` on `#fbfbf8`) | **10.56:1** (`#8fd0ea` on `#141816`) | 3:1 |
| `--focus` | `--surface` | **7.61:1** (`#0b5a7a` on `#ffffff`) | **9.65:1** (`#8fd0ea` on `#1b211e`) | 3:1 |
| `--focus` | `--surface-subtle` | **6.89:1** (`#0b5a7a` on `#f3f4f0`) | **9.00:1** (`#8fd0ea` on `#202723`) | 3:1 |
| `--focus` | `--brand-tint` | **6.53:1** (`#0b5a7a` on `#e6f0e9`) | **7.98:1** (`#8fd0ea` on `#1c3326`) | 3:1 |
| `--border-strong` | `--bg` | **4.71:1** (`#6b736e` on `#fbfbf8`) | **4.82:1** (`#7d8781` on `#141816`) | 3:1 |
| `--border-strong` | `--surface` | **4.88:1** (`#6b736e` on `#ffffff`) | **4.41:1** (`#7d8781` on `#1b211e`) | 3:1 |
| `--brand` | `--bg` | **7.70:1** (`#1a5c38` on `#fbfbf8`) | **9.67:1** (`#7fcf9f` on `#141816`) | 4.5:1 |
| `--brand` | `--surface` | **7.98:1** (`#1a5c38` on `#ffffff`) | **8.83:1** (`#7fcf9f` on `#1b211e`) | 4.5:1 |
| `--on-brand` | `--brand` | **7.98:1** (`#ffffff` on `#1a5c38`) | **9.67:1** (`#141816` on `#7fcf9f`) | 4.5:1 |
| `--fg` | `--brand-tint` | **14.29:1** (`#1b1f1d` on `#e6f0e9`) | **11.67:1** (`#ecefea` on `#1c3326`) | 4.5:1 |
| `--brand` | `--brand-tint` | **6.84:1** (`#1a5c38` on `#e6f0e9`) | **7.30:1** (`#7fcf9f` on `#1c3326`) | 4.5:1 |
| `--theme-agriculture` | `--bg` | **4.60:1** (`#00826a` on `#fbfbf8`) | **5.94:1** (`#00a888` on `#141816`) | 3:1 |
| `--theme-agriculture` | `--surface` | **4.77:1** (`#00826a` on `#ffffff`) | **5.42:1** (`#00a888` on `#1b211e`) | 3:1 |
| `--theme-food-security` | `--bg` | **4.48:1** (`#9a6c00` on `#fbfbf8`) | **6.49:1** (`#d28e05` on `#141816`) | 3:1 |
| `--theme-food-security` | `--surface` | **4.65:1** (`#9a6c00` on `#ffffff`) | **5.93:1** (`#d28e05` on `#1b211e`) | 3:1 |
| `--theme-trade` | `--bg` | **4.77:1** (`#1f6fd0` on `#fbfbf8`) | **5.22:1** (`#338ced` on `#141816`) | 3:1 |
| `--theme-trade` | `--surface` | **4.95:1** (`#1f6fd0` on `#ffffff`) | **4.77:1** (`#338ced` on `#1b211e`) | 3:1 |
| `--theme-climate` | `--bg` | **4.66:1** (`#c0447a` on `#fbfbf8`) | **4.84:1** (`#e24d8b` on `#141816`) | 3:1 |
| `--theme-climate` | `--surface` | **4.83:1** (`#c0447a` on `#ffffff`) | **4.42:1** (`#e24d8b` on `#1b211e`) | 3:1 |
| `--theme-agriculture` | `--brand-tint` | **4.09:1** (`#00826a` on `#e6f0e9`) | **4.49:1** (`#00a888` on `#1c3326`) | 3:1 |
| `--theme-food-security` | `--brand-tint` | **3.98:1** (`#9a6c00` on `#e6f0e9`) | **4.91:1** (`#d28e05` on `#1c3326`) | 3:1 |
| `--theme-trade` | `--brand-tint` | **4.24:1** (`#1f6fd0` on `#e6f0e9`) | **3.94:1** (`#338ced` on `#1c3326`) | 3:1 |
| `--theme-climate` | `--brand-tint` | **4.14:1** (`#c0447a` on `#e6f0e9`) | **3.65:1** (`#e24d8b` on `#1c3326`) | 3:1 |
| `--info` | `--info-tint` | **6.54:1** (`#0b5a7a` on `#e3f0f5`) | **8.19:1** (`#8fd0ea` on `#12303b`) | 4.5:1 |
| `--success` | `--success-tint` | **5.65:1** (`#1a6b3c` on `#e4f2e8`) | **7.89:1** (`#86d19f` on `#15301f`) | 4.5:1 |
| `--warning` | `--warning-tint` | **6.25:1** (`#7a5200` on `#fdf3d7`) | **8.03:1** (`#f0c35a` on `#3a2e0c`) | 4.5:1 |
| `--danger` | `--danger-tint` | **6.25:1** (`#a3271f` on `#fbe9e7`) | **7.77:1** (`#f4a39b` on `#3d1a17`) | 4.5:1 |
| `--fg` | `--info-tint` | **14.32:1** (`#1b1f1d` on `#e3f0f5`) | **11.97:1** (`#ecefea` on `#12303b`) | 4.5:1 |
| `--fg` | `--success-tint` | **14.41:1** (`#1b1f1d` on `#e4f2e8`) | **12.28:1** (`#ecefea` on `#15301f`) | 4.5:1 |
| `--fg` | `--warning-tint` | **15.06:1** (`#1b1f1d` on `#fdf3d7`) | **11.49:1** (`#ecefea` on `#3a2e0c`) | 4.5:1 |
| `--fg` | `--danger-tint` | **14.21:1** (`#1b1f1d` on `#fbe9e7`) | **13.32:1** (`#ecefea` on `#3d1a17`) | 4.5:1 |

Not in this table: the map class ramps and no-data grey (see "Exception" above, D-136), the data-chart colours (validated by the dataviz palette checks in M2-07 and M2-09), and the colours of the `--on-brand` inner focus ring against `--brand`, which `tokens.test.ts` checks separately in both themes.

## Manual results

**Pending (owner action 15). Nothing has been recorded here by a person.** The automated steps are listed above, and every step that needs a person is marked "not run". Follow [`docs/a11y/MANUAL_REVIEW_SCRIPT.md`](a11y/MANUAL_REVIEW_SCRIPT.md) and record here the devices, browsers, screen-reader versions, and results.

## Open items

- **Manual pass (owner action 15):** NVDA with Firefox, VoiceOver if available, and a physical phone at 200% text. Pending.
- The interactive (MapLibre) map's keyboard path is the app's own area navigation; the simple map is always offered beside it. Manual confirmation pending.
- Touch scrolling and pinch on a real device are not covered by the automated runs.

## Evidence

- Walkthrough script, findings, and screenshots: produced in this session's scratch space and not committed (screenshots of real data are large and change with each release). The findings above are transcribed from them.
- Regression: `tests/e2e/reflow.spec.ts` (320 px, six pages), and axe in every e2e spec (`tests/e2e/axe.ts`).
