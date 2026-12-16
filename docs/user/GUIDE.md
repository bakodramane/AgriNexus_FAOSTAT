# AgriNexus user guide

**English** · [Français](GUIDE.fr.md)

> AgriNexus is an independent open-source project by Dramane Bako. It is not an official product of the Food and Agriculture Organization of the United Nations (FAO) or the United Nations, and is not endorsed by them.

This guide was checked against the local candidate release `2026-12-agri-fs-climate-18`. AgriNexus is not deployed yet: to follow it, you need a local build (see [the README](../../README.md#for-developers)).

**Contents:** [Find an indicator](#find-an-indicator) · [Read a map](#read-a-map-and-its-legend) · [Compare areas](#compare-areas) · [Follow a crop](#follow-a-crop-from-production-to-trade) · [Data catalogue](#use-the-data-catalogue) · [Export and cite](#export-with-citations) · [Language, theme, low bandwidth](#switch-language-theme-and-low-bandwidth-mode) · [Share](#share-a-view) · [Limits](#limits)

## Find an indicator

1. Type in the search box under the navigation, for example "wheat production".
2. Choose a result. An indicator opens in the Data catalogue; a country opens its profile.
3. On an indicator's catalogue page, choose **Open in Agriculture** (or the module offered).

Or open a module and choose a **Theme**, then an **Indicator**.

## Read a map and its legend

1. Open **Agriculture** and choose "Wheat production".
2. Read the heading: it names the indicator and the period. The coverage line under it says how many areas have a number.
3. The legend under the map lists the value classes from lowest to highest, then "No data". Where they apply, it also lists values reported without a number and disputed areas.
4. A hatched area on the map has no number to colour, for example a value published as `<2.5`. It is not zero.
5. Read exact values in **Values by area** below the map. Select a country name to see its trend.

The class swatches in the legend are currently drawn hatched instead of coloured (see [Limits](#limits)).

![Map of the prevalence of undernourishment with hatched areas where the value is published below a threshold](../screenshots/food-security--2026-12-agri-fs-climate-18.png)

Use **Previous period** and **Next period** to move through time, **Change between two periods** to map a difference, and **Simple map** if the interactive map is slow.

## Compare areas

1. Open **Compare** and choose an **Indicator**.
2. Under **Add an area**, choose a country and select **Add**. Add at least two, at most five.
3. Read the chart and the table below it. A line breaks where there is no number.
4. For two indicators, choose **Compare on split maps** or **Compare on a scatter plot**. Read the caveats beside the scatter plot: association is not causation.

![Line chart comparing cocoa bean production in three countries](../screenshots/compare--2026-12-agri-fs-climate-18.png)

A **Country profile** also sets one area beside a published region, under its regional comparison.

## Follow a crop from production to trade

1. Open **Agriculture**, choose "Wheat production", and select a country.
2. Under **Wheat in other modules**, choose **Trade of Wheat**. The country and year are kept.
3. **Trade** shows national import and export totals. Change **Flow** and **Measure** as needed.
4. Under **Food balance**, open the country's food balance. Its group, "Wheat and products", is wider than the traded item.

Partner countries are not shown in this release: the page says so under **Trading partners**.

![Trade page showing the notice that bilateral partner data are withheld](../screenshots/trade--2026-12-agri-fs-climate-18.png)

## Use the Data catalogue

1. Open **Data catalogue**.
2. **Indicators** lists every series. Search by code or name, or filter by domain, theme, licence, or coverage.
3. Open an indicator to read its definition, unit, coverage, licence, and citation.
4. **FAOSTAT domains & roadmap** shows which domains are not in the release, with links to FAO.
5. **Example gallery** opens worked examples pinned to the release.

![Data catalogue with its section buttons and filters](../screenshots/catalogue--2026-12-agri-fs-climate-18.png)

## Export with citations

1. Under **Downloads**, take **This period (CSV)** or **All periods (CSV)**. Each row carries the source release, status, and flags, but not the citation text.
2. Also take **Sources and licences (JSON)**: it holds the citation, the licence, and the disclaimer. Keep it with the CSV.
3. **Export map** and **Export chart** save SVG or PNG images with the source, release, licence, and disclaimer in the caption. The caption does not hold the full citation.
4. On a **Country profile**, **Full profile (CSV)** includes the citation in each row, and **Print country brief** lists the sources.
5. **Reproduce this view** shows the series codes, citations, downloads, and a recipe command.

To cite, see [How to cite](../../README.md#how-to-cite).

## Switch language, theme, and low-bandwidth mode

- **English** or **Français** at the top changes the language. Citations stay in English.
- **System**, **Light**, or **Dark** changes the theme. Your choice is remembered in this browser.
- **Low-bandwidth mode** opens the simple map and holds back earlier years until you choose **Load earlier years**.

## Share a view

1. Set up the view you want.
2. Choose **Share link** at the top. The copied link names the data release.
3. If a link names a release that is not available, the app says so and shows the current one.

The theme is not part of the link.

## Limits

- **No partner flows** in this release: no flow maps, partner tables, regional shares, or partner CSVs.
- **Legend colours:** class swatches are drawn hatched instead of coloured. Use the order of the ranges and the values table.
- **"Experimental":** most series (326 of 334) carry this status. The MODIS land-cover series also say so in their names.
- **No rank** for the MODIS land-cover series, the monthly food price index, or the agricultural census series. Regions and groups are never ranked.
- **Derived values** are AgriNexus calculations, not FAOSTAT statistics.
- **Accessibility:** WCAG 2.2 AA is the target; the manual pass is still pending.
