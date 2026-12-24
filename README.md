# AgriNexus: Exploring the Power of FAOSTAT Data

**English** · [Français](README.fr.md)

An independent open-source analytical atlas showcasing the potential of FAOSTAT data through interactive maps, integrated statistics and reproducible analytical tools.

> AgriNexus is an independent open-source project by Dramane Bako. It is not an official product of the Food and Agriculture Organization of the United Nations (FAO) or the United Nations, and is not endorsed by them.

For official statistics, visit [FAOSTAT](https://www.fao.org/faostat/en/).

## Status

AgriNexus is deployed at <https://bakodramane.github.io/AgriNexus_FAOSTAT/> with the data release `2026-12-faostat-ne-21`. The deployed build dates from 21 December 2026, before the interface work shown in the screenshots here (the new home page, navigation and Settings menu, table filters, and phone filter panel). Those changes reach the site when the owner runs the deploy workflow. The screenshots come from the current code on `2026-12-faostat-ne-21`. The manual screen-reader and phone accessibility pass (owner action 15) has not been done. Open decisions are listed under "Owner actions" in [the project status](docs/PROJECT_STATUS.md).

## What the atlas covers

These counts come from the manifest of the locally built `2026-12-faostat-ne-21` (FAOSTAT and Natural Earth only; not yet published):

- **334 series**: 223 published in FAOSTAT and 111 derived by AgriNexus.
- **369 geographies** (countries, territories, historical areas, regions, and groups).
- **2,825,374 observations.**

| Content | Sources in this release |
|---|---|
| Agriculture, land, and inputs | FAOSTAT QCL, RL, RFN, RP, WCAD, OA |
| Food security, diets, and prices | FAOSTAT FS, CAHD, CP |
| Trade totals and food balances | FAOSTAT TCL, FBS |
| Climate and resources | FAOSTAT ET, GT, SDGB, LC |
| Map boundaries (supplementary) | Natural Earth |

This is 15 of the 69 FAOSTAT domains in FAO's bulk catalogue of 14 December 2026. The Data catalogue in the app lists the others and links to FAO.

**Not in this release:**

- **Bilateral partner flows** (FAOSTAT detailed trade matrix): flow maps, partner tables, regional shares, and partner CSV files. Third-party terms are under review (owner action 12). Trade shows national totals only.
- **UNICEF, WHO, and World Bank Joint Child Malnutrition Estimates (JME)** are held until redistribution terms are confirmed. FAOSTAT's own child stunting, wasting, and overweight series are included and cite FAOSTAT.
- **Employment in agriculture** (FAOSTAT OEA) is held back.
- **Acute food insecurity** (IPC and Cadre Harmonisé) data. No phase is shown or inferred.

## Modules

### Overview

The home page: a world map of cereal production for the latest well-covered year, and beside it the latest published World value of five indicators, each with its own period, unit, status, and source. Three headlines show in full and two sit under "More headlines".

![Home: the world map of cereal production with its legend, and the panel with the selected-area card and the World headline cards, each with its period, unit, status, and source](docs/screenshots/home--2026-12-faostat-ne-21.png)

The navigation, search, Share link, and the Settings menu (language, theme, and low-bandwidth mode) are at the top of every page.

![Home with the Settings menu open: language, theme, and low-bandwidth mode](docs/screenshots/home-settings--2026-12-faostat-ne-21.png)

### Agriculture

Crops, livestock, land use, inputs, and farm structure by country: a map, a ranked table, a trend, and downloads.

![World map of wheat production in 2024, shaded by value class, with its legend: a coloured swatch for each class](docs/screenshots/agriculture--2026-12-faostat-ne-21.png)

Tables have a "Filter by name" field and show the first 25 rows until "Show all" is chosen; downloads hold every row.

![Table of wheat production by area with "Fra" typed in the Filter by name field, the count of rows shown, and proportional bars](docs/screenshots/agriculture-table--2026-12-faostat-ne-21.png)

### Food security

Undernourishment, food insecurity experience, the cost of a healthy diet, nutrition, and food prices. Measures that mean different things are never combined.

![World map of the prevalence of undernourishment, 2023–2025, with hatching for values published below a threshold, and its legend with a coloured swatch for each class](docs/screenshots/food-security--2026-12-faostat-ne-21.png)

### Trade

Each area's imports and exports as it reports them, balances, unit values, and food balances. Partner flows are not in this release.

![End of the table of national wheat import totals, the download buttons, and the message that partner data for Egypt are not in this release](docs/screenshots/trade--2026-12-faostat-ne-21.png)

### Climate & Resources

Temperature change on land, emissions by scope, water, irrigation, and land cover. Each keeps its baseline, scope, and period.

![World map of temperature change on land in the 2025 meteorological year, with its legend: a coloured swatch for each class](docs/screenshots/climate--2026-12-faostat-ne-21.png)

### Compare

One indicator across two to five areas, two maps side by side, a scatter plot with stated caveats, and worked story presets.

![Line chart of cocoa bean production in Côte d’Ivoire, Ghana, and Nigeria, 1961 to 2024](docs/screenshots/compare--2026-12-faostat-ne-21.png)

### Country profile

One area across the thematic modules. Each card keeps its own period, unit, status, and source; nothing is combined into a score.

![Country profile of Burkina Faso with download buttons and the first production cards](docs/screenshots/profile--2026-12-faostat-ne-21.png)

### Data catalogue

Every indicator in the release with its definition, licence, and citation, the FAOSTAT domains not yet integrated, and an example gallery.

![Data catalogue with the count of integrated FAOSTAT domains, section buttons, and filters](docs/screenshots/catalogue--2026-12-faostat-ne-21.png)

### Build with FAOSTAT

A toolkit for developers and analysts: the FAOSTAT bulk-download workflow and standalone [recipes](recipes/) in Python, R, and TypeScript that need no account.

![Build with FAOSTAT page with the independent-project notice and the first bulk-download step](docs/screenshots/build--2026-12-faostat-ne-21.png)

### French, dark theme, and phones

| French interface | Dark theme |
|---|---|
| ![French interface: map of the prevalence of undernourishment, with its legend](docs/screenshots/food-security-fr--2026-12-faostat-ne-21.png) | ![Dark theme: map of maize production, with its legend](docs/screenshots/agriculture-dark--2026-12-faostat-ne-21.png) |

| Phone: home | Phone: filters | Phone: map | Phone: navigation |
|---|---|---|---|
| ![Phone, 360 px wide: the home page with the header, the Menu button, and the start of the map](docs/screenshots/phone-home--2026-12-faostat-ne-21.png) | ![Phone, 360 px wide: the Filters panel open over Agriculture, with a Done button](docs/screenshots/phone-filters--2026-12-faostat-ne-21.png) | ![Phone, 360 px wide: wheat production map and its legend](docs/screenshots/phone-agriculture--2026-12-faostat-ne-21.png) | ![Phone, 360 px wide: header, navigation, and Food security introduction](docs/screenshots/phone-food-security--2026-12-faostat-ne-21.png) |

| Phone: profile | Phone: trade message |
|---|---|
| ![Phone, 360 px wide: Burkina Faso profile with one card per row](docs/screenshots/phone-profile--2026-12-faostat-ne-21.png) | ![Phone, 360 px wide: message that partner data are not in this release](docs/screenshots/phone-trade--2026-12-faostat-ne-21.png) |

How the images were made: [docs/screenshots](docs/screenshots/README.md). For step-by-step tasks, read the [user guide](docs/user/GUIDE.md).

## Get the data yourself: the FAOSTAT API

AgriNexus builds its releases from FAOSTAT's bulk downloads. It also reaches FAOSTAT through the FAOSTAT API, using developer credentials, for the domain catalogue and code lists.

Anyone can register for developer access on the [FAOSTAT API Developer Portal](https://www.fao.org/faostat/en/#developer-portal) (fao.org), which has a query builder and the API documentation. The data are provided under the [FAO statistical database Terms of Use](https://www.fao.org/contact-us/terms/db-terms-of-use/en/) (fao.org).

A minimal example: sign in, then request wheat production for Italy in 2022 (domain QCL, area 106, item 15, element 2510 as in the portal's example; element codes in the API can differ from those in the bulk files, so confirm them in the query builder).

```bash
curl -X POST https://faostatservices.fao.org/api/v1/auth/login \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "username=<YOUR_ACCOUNT_EMAIL>" \
  --data-urlencode "password=<YOUR_PASSWORD>"

curl "https://faostatservices.fao.org/api/v1/en/data/QCL?area=106&item=15&element=2510&year=2022" \
  -H "Authorization: Bearer <YOUR_ACCESS_TOKEN>"
```

The sign-in reply returns the access token in the field `AuthenticationResult.AccessToken`; it lasts 60 minutes. Replace each placeholder in angle brackets with your own value, and keep your token private. FAO lists three community-driven libraries for the API: the Python package [faostat](https://pypi.org/project/faostat/), the R package [FAOSTAT](https://cran.r-project.org/package=FAOSTAT), and [faostat-mcp](https://github.com/berba-q/faostat-mcp). They are community projects: AgriNexus does not maintain or endorse them.

> AgriNexus is an independent open-source project by Dramane Bako. It is not an official product of the Food and Agriculture Organization of the United Nations (FAO) or the United Nations, and is not endorsed by them.

## How values are labelled

- Every indicator says where it comes from: **published by FAO in FAOSTAT**, **from a supplementary source** (named), or **derived by AgriNexus**, with the method. Derived and supplementary values are not FAOSTAT statistics.
- **Missing is not zero.** A missing, suppressed, or not applicable value stays empty in tables and files.
- **Flags and statuses are kept** (for example observed, estimated, imputed, modelled), with bounds where the publisher gives them.
- **Censored values are shown as published.** A value such as `<2.5` is a reporting threshold: it is never ranked or coloured as a number.

## Known limits of this release

- **"Experimental" label:** the app marks 326 of the 334 series with the status "experimental" from its series register. Only the temperature, emissions, and water series are not marked.
- **Ranking:** nine series are not ranked: the two MODIS land-cover series, the monthly food price index, and the six agricultural census series. Other series marked experimental are ranked.

## Accessibility, low bandwidth, and privacy

- **Accessibility:** the target is WCAG 2.2 AA. It is a target, not a conformance claim: automated checks run in the tests, and the manual screen-reader and phone pass is still pending (owner action 15). See [the accessibility review](docs/ACCESSIBILITY_REVIEW.md).
- **Low-bandwidth mode:** maps start as a simple map, and earlier years load only when you ask. Measured load figures are in [performance](docs/PERFORMANCE.md).
- **Privacy:** no accounts, no cookies, no trackers, no upload, and no server of ours. Your theme choice is kept in your browser's local storage. See [security](docs/SECURITY.md).

## How to cite

**The atlas.** Give the developer, the title, the repository, the data release you used, and the date you accessed it:

> Dramane Bako. *AgriNexus: Exploring the Power of FAOSTAT Data*. https://github.com/bakodramane/AgriNexus_FAOSTAT. Data release [release id]. Accessed [date].

The app shows the release id on the Overview page. The deployed release is `2026-12-faostat-ne-21`. [CITATION.cff](CITATION.cff) holds the same project details.

**The data.** Cite the original source, not AgriNexus. Copy the citation the app shows for the indicator: in the Data catalogue under "Source release, licence, and citation", in "Reproduce this view", or in the "Sources and licences (JSON)" download. For example, for crop production in this release:

> FAO. 2025. FAOSTAT: Production: Crops and livestock products. Accessed on 12 December 2026. https://www.fao.org/faostat/en/#data/QCL. Licence: CC BY 4.0.

## For developers

- Install, test, and build commands: [CLAUDE.md, "Commands"](CLAUDE.md#commands).
- Building and publishing a data release: [docs/RELEASING.md](docs/RELEASING.md).
- Standalone recipes: [recipes/](recipes/).
- Specification, decisions, and status: [docs/](docs/), starting with [the build brief](docs/agent/BUILD_BRIEF.md) and [the project status](docs/PROJECT_STATUS.md).

## Licences

- **Code:** [LICENSE](LICENSE) (Apache License 2.0).
- **Third-party and ported code:** [NOTICE](NOTICE).
- **Data:** each source has its own terms, recorded in [the licence register](docs/LICENCE_REGISTER.md). The code licence does not cover the data.
