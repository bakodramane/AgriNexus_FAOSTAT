# AgriNexus user guide

**English** · [Français](GUIDE.fr.md)

> AgriNexus is an independent open-source project by Dramane Bako. It is not an official product of the Food and Agriculture Organization of the United Nations (FAO) or the United Nations, and is not endorsed by them.

This guide describes the current code, checked against the data release `2026-12-faostat-ne-21`. The deployed site at <https://bakodramane.github.io/AgriNexus_FAOSTAT/> shows the same data but still has the build of 21 December 2026, so some steps below (the home page map, the Settings menu, table filters, and the phone Filters panel) appear there only after the owner redeploys. To follow this guide today, use a local build (see [the README](../../README.md#for-developers)).

**Contents:** [Start on the home page](#start-on-the-home-page) · [Find an indicator](#find-an-indicator) · [Read a map](#read-a-map-and-its-legend) · [Find a row in a table](#find-a-row-in-a-table) · [Filters on a phone](#use-the-filters-on-a-phone) · [Compare areas](#compare-areas) · [Follow a crop](#follow-a-crop-from-production-to-trade) · [Data catalogue](#use-the-data-catalogue) · [Export and cite](#export-with-citations) · [Language, theme, low bandwidth](#switch-language-theme-and-low-bandwidth-mode) · [Share](#share-a-view) · [Limits](#limits)

## Start on the home page

1. Open the site, or choose **Overview** in the navigation. The first thing you see is a world map of cereal production, for the latest year in which most areas have a number. The line under the map says which year is shown and why.
2. Beside the map (below it on a phone) the **legend** comes first, then a **Selected area** card. Select a country on the map to see its value and details there.
3. **World headlines** shows five indicators, each with its own period, unit, status, and source. The periods differ, and the values are never combined. Three show in full. Open **More headlines (2)** for the other two.
4. Further down, **Where to start** has a card for each theme: Agriculture, Food security, Trade, and Climate & Resources.

![The home page: the world map of cereal production with its legend, and the panel with the selected-area card and the World headline cards](../screenshots/home--2026-12-faostat-ne-21.png)

### The navigation and Settings

- The module names run along the top of every page. When they do not fit, they sit behind a **Menu** button. The page you are on is marked and in bold.
- **Settings** at the top right shows the language you use, for example "Settings · EN". It holds language, theme, and low-bandwidth mode (see [Switch language, theme, and low-bandwidth mode](#switch-language-theme-and-low-bandwidth-mode)).
- **Share link** copies the address of the view you have set up.

![The home page with the Settings menu open: language, theme, and low-bandwidth mode](../screenshots/home-settings--2026-12-faostat-ne-21.png)

## Find an indicator

1. Type in the search box at the top of the page, for example "wheat production".
2. Choose a result. An indicator opens in the Data catalogue; a country opens its profile.
3. On an indicator's catalogue page, choose **Open in Agriculture** (or the module offered).

Or open a module and choose a **Theme**, then an **Indicator**.

## Read a map and its legend

1. Open **Agriculture** and choose "Wheat production".
2. Read the heading: it names the indicator and the period. The coverage line under it says how many areas have a number.
3. The legend under the map lists the value classes from lowest to highest, then "No data". Where they apply, it also lists values reported without a number and disputed areas.
4. A hatched area on the map has no number to colour, for example a value published as `<2.5`. It is not zero.
5. Read exact values in **Values by area** below the map. Select a country name to see its trend.

![Map of the prevalence of undernourishment with hatched areas where the value is published below a threshold, and its legend with a coloured swatch for each class](../screenshots/food-security--2026-12-faostat-ne-21.png)

Use **Previous period** and **Next period** to move through time, **Change between two periods** to map a difference, and **Simple map** if the interactive map is slow.

## Find a row in a table

1. **Values by area** (and the change table and the trade partner table) start with the first 25 rows, so a long table stays short. A line above the table says how many rows you see: "Showing 25 of 203 rows".
2. Type part of a name in **Filter by name**. Capitals and accents do not matter: "cote" finds "Côte d’Ivoire". A country keeps its rank from the full table, so a filtered row still shows where the country stands.
3. Choose **Show all** to see every row, and **Show first 25** to go back.
4. A thin bar under each value shows its size against the largest value in the whole table. The table draws no bars when any value is negative or the units differ.
5. A line under the filter reminds you that downloads hold every row, whatever the filter and the rows shown.

![The table of wheat production by area, with "Fra" typed in Filter by name, one row shown, and the bars](../screenshots/agriculture-table--2026-12-faostat-ne-21.png)

## Use the filters on a phone

On a screen narrower than 48 rem (768 px at the usual text size), the choices that change what the page shows sit behind a **Filters** button. It reads **Filters (2)** when two of them differ from the page's starting view.

1. Choose **Filters**. A panel opens over the page with the theme, the indicator, what to show, how the colour classes work, and the map mode.
2. Make your choices. They apply as you make them, and the page behind the panel changes with them.
3. Choose **Done** to close the panel. **Close** and the Escape key close it too, and your place on the page is kept.

The period slider and the play buttons stay on the page itself. On a wider screen the same choices are on the page and there is no panel.

![The Filters panel over Agriculture on a phone, with a Done button](../screenshots/phone-filters--2026-12-faostat-ne-21.png)

## Compare areas

1. Open **Compare** and choose an **Indicator**.
2. Under **Add an area**, choose a country and select **Add**. Add at least two, at most five.
3. Read the chart and the table below it. A line breaks where there is no number. With one to four areas, each line is named at its right end, at the last year that has a number. With five areas the names stay in the legend, so the labels do not crowd each other.
4. Hover over the chart to see a tooltip that lists every area for that year: the value with its unit, the flag letters, and the status when it is not plain observed data. An area with no number that year reads "No data", never 0.
5. For two indicators, choose **Compare on split maps** or **Compare on a scatter plot**. Read the caveats beside the scatter plot: association is not causation.

![Line chart comparing cocoa bean production in three countries](../screenshots/compare--2026-12-faostat-ne-21.png)

A **Country profile** also sets one area beside a published region, under its regional comparison.

## Follow a crop from production to trade

1. Open **Agriculture**, choose "Wheat production", and select a country.
2. Under **Wheat in other modules**, choose **Trade of Wheat**. The country and year are kept.
3. **Trade** shows national import and export totals. Change **Flow** and **Measure** as needed.
4. Under **Food balance**, open the country's food balance. Its group, "Wheat and products", is wider than the traded item.

Partner countries are not in this release. Under **Trading partners** the page says "Partner-level trade is withheld in this release", names each part that is not shown, says why in plain words (the FAOSTAT notes that the detailed trade matrix may carry extra redistribution terms that are not confirmed yet), and links to the source and licence of that domain in the Data catalogue. A part that is withheld is not zero.

![Trade page showing the message that partner-level trade is withheld](../screenshots/trade--2026-12-faostat-ne-21.png)

## Use the Data catalogue

1. Open **Data catalogue**.
2. **Indicators** lists every series. Search by code or name, or filter by domain, theme, licence, or coverage.
3. Open an indicator to read its definition, unit, coverage, licence, and citation.
4. **FAOSTAT domains & roadmap** shows which domains are not in the release, with links to FAO.
5. **Example gallery** opens worked examples pinned to the release.

![Data catalogue with its section buttons and filters](../screenshots/catalogue--2026-12-faostat-ne-21.png)

## Export with citations

1. Under **Downloads**, take **This period (CSV)** or **All periods (CSV)**. Each row carries the source release, status, and flags, but not the citation text.
2. Also take **Sources and licences (JSON)**: it holds the citation, the licence, and the disclaimer. Keep it with the CSV.
3. **Export map** and **Export chart** save SVG or PNG images with the source, release, licence, and disclaimer in the caption. The caption does not hold the full citation.
4. On a **Country profile**, **Full profile (CSV)** includes the citation in each row, and **Print country brief** lists the sources.
5. **Reproduce this view** shows the series codes, citations, downloads, and a recipe command.

To cite, see [How to cite](../../README.md#how-to-cite).

## Switch language, theme, and low-bandwidth mode

- The **Settings** button at the top right (it shows the current language, for example “Settings · EN”) opens language, theme, and low-bandwidth mode.
- **English** or **Français** in that menu changes the language. Citations stay in English.
- **System**, **Light**, or **Dark** changes the theme. Your choice is remembered in this browser.
- **Low-bandwidth mode** opens the simple map and holds back earlier years until you choose **Load earlier years**.

## Share a view

1. Set up the view you want.
2. Choose **Share link** at the top. The copied link names the data release.
3. If a link names a release that is not available, the app says so and shows the current one.

The theme is not part of the link.

## Limits

- **No partner flows** in this release: no flow maps, partner tables, regional shares, or partner CSVs.
- **"Experimental":** most series (326 of 334) carry this status. The MODIS land-cover series also say so in their names.
- **No rank** for the MODIS land-cover series, the monthly food price index, or the agricultural census series. Regions and groups are never ranked.
- **Derived values** are AgriNexus calculations, not FAOSTAT statistics.
- **Accessibility:** WCAG 2.2 AA is the target; the manual pass is still pending.
