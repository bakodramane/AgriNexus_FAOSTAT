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

## Open items

- A screen-reader pass (NVDA with Firefox, and VoiceOver on iOS) over the map, the slider, the comparison chart, and the profile. This is owner-assisted or for a later session with those tools. Target: before the M6 release candidate, and earlier if a reader reports a problem.
- A physical-phone pass at 200% text size.
- The interactive (MapLibre) map's keyboard support depends on MapLibre's own controls. The simple map is the keyboard path and is always offered beside it.

## Evidence

- Walkthrough script, findings, and screenshots: produced in this session's scratch space and not committed (screenshots of real data are large and change with each release). The findings above are transcribed from them.
- Regression: `tests/e2e/reflow.spec.ts` (320 px, six pages), and axe in every e2e spec (`tests/e2e/axe.ts`).
