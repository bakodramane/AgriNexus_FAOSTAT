"""Harmonise JME rows from the UNICEF SDMX data file into contract records (M2-05; R-DATA-10, R-STAT-01).

What is published, and why:

- **Totals only.** A row is a total when every disaggregation (age, wealth quintile, residence, maternal
  education, head of household) is ``_T``; sex is ``_T`` by the query. Other rows are skipped and counted.
- **Status, explicitly.** ``OBS_STATUS`` codes map to a status only where :data:`OBS_STATUS` names them
  (from the ``CL_OBS_STATUS`` names). An unknown code is an error, never a default. An empty status is
  accepted only for a series that declares what it means (``status_if_empty``): the modelled indicators,
  which ``CL_UNICEF_INDICATOR`` names "Modeled Estimates". The upstream app defaulted unknown codes to
  observed and called every empty status a modelled estimate, survey rows included.
- **Modelled kept apart from surveys.** Stunting and overweight are annual modelled series; wasting is a
  survey series. A wasting row with an empty status (JME's regional modelled estimates) is not a survey
  estimate and does not enter the survey series.
- **Survey periods.** One identity per published year or month (``survey-2021``, ``survey-2021-10``,
  :func:`agrinexus.parse.parse_survey_period`), never an annual period. Rows from surveys JME does not
  prefer (``DATA_SOURCE_PRIORITY`` 0) are skipped and counted.
- **Uncertainty.** ``LOWER_BOUND`` and ``UPPER_BOUND`` carry the series' uncertainty type: model bounds for
  modelled series, confidence intervals for surveys, with no level (none is stated in the data or the
  structure). Both sides or neither; lower <= value <= upper.
- **Areas.** Countries by ISO 3166 alpha-3 code, to M49 through Natural Earth's ISO codes, then to the
  release's geography table. Aggregates only where ``config/sources.yaml`` maps them (the global code to
  FAOSTAT's World); UNICEF's other regional groupings are skipped and counted until their membership is
  checked against M49 regions.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Any

from agrinexus.harmonise import Harmonised, Issues, SeriesDef, SeriesKey
from agrinexus.parse import ParseError, parse_period, parse_survey_period, parse_value

DOMAIN = "NUTRITION"
DISAGGREGATIONS = ("AGE", "WEALTH_QUINTILE", "RESIDENCE", "MATERNAL_EDU_LVL", "HEAD_OF_HOUSE")
TOTAL = "_T"

# CL_OBS_STATUS (UNICEF, 1.0) codes that may enter a release, with the code's name in the codelist.
OBS_STATUS: dict[str, str] = {
    "RA": "observed",  # Reanalysed (survey microdata reanalysed by JME)
    "RP": "observed",  # Reported (survey report)
    "ER": "observed",  # External Reanalysis
    "AD": "estimated",  # Adjusted
}
NUMERIC_STATUSES = frozenset({"observed", "estimated", "imputed", "modelled", "provisional"})


def row_ref(row: Mapping[str, str]) -> str:
    """``JME:BFA:NT_ANT_WHZ_NE2:2021-10``: area, indicator, and time of a total row."""
    return f"JME:{row['REF_AREA']}:{row['INDICATOR']}:{row['TIME_PERIOD']}"


def is_total(row: Mapping[str, str]) -> bool:
    return all(row[d] == TOTAL for d in DISAGGREGATIONS)


def status_of(code: str, sd: SeriesDef) -> str:
    """Contract status for an ``OBS_STATUS`` code under a series; raises :class:`ParseError`."""
    if code == "":
        if sd.status_if_empty is None:
            raise ParseError("empty OBS_STATUS in a series that does not define it")
        return sd.status_if_empty
    if code not in OBS_STATUS:
        raise ParseError(f"OBS_STATUS {code!r} is not mapped")
    return OBS_STATUS[code]


def _bound(raw: str) -> float | None:
    v = parse_value(raw)
    if v.censored:
        raise ParseError(f"censored bound {raw!r}")
    return v.numeric_value


def area_geo(
    row: Mapping[str, str],
    iso3_m49: Mapping[str, str],
    by_m49: Mapping[str, dict[str, Any]],
    aggregates: Mapping[str, dict[str, Any]],
) -> dict[str, Any] | None:
    code = row["REF_AREA"]
    if row["REPORTING_LVL"] == "C":
        m49 = iso3_m49.get(code)
        return by_m49.get(m49) if m49 else None
    return aggregates.get(code)


def harmonise(
    rows: Iterable[Mapping[str, str]],
    source_release_id: str,
    series: Mapping[SeriesKey, SeriesDef],
    geographies: Mapping[str, dict[str, Any]],
    iso3_m49: Mapping[str, str],
    aggregate_areas: Mapping[str, str],
    issues: Issues,
    into: Harmonised | None = None,
) -> Harmonised:
    """Add the JME rows' observations, periods, geographies, and series to ``into``.

    ``geographies`` is the release's table by FAOSTAT area code; ``aggregate_areas`` maps a UNICEF
    aggregate code to one of its FAOSTAT area codes (``config/sources.yaml``).
    """
    out = into or Harmonised()
    by_m49 = {
        str(g["m49"]): g
        for g in geographies.values()
        if g.get("m49") and g["geo_type"] in ("country", "territory")
    }
    aggregates = {code: geographies[area] for code, area in aggregate_areas.items() if area in geographies}
    defs = {(k[1], k[2]): sd for k, sd in series.items() if k[0] == DOMAIN}
    seen: set[tuple[str, str, str]] = set()
    for row in rows:
        sd = defs.get((row["INDICATOR"], row["UNIT_MEASURE"]))
        if sd is None:
            issues.skip(
                "no_series_definition",
                "Rows of items and elements without a series definition are not published.",
                f"{DOMAIN}:{row['INDICATOR']}:{row['UNIT_MEASURE']}",
            )
            continue
        if not is_total(row):
            issues.skip(
                "disaggregation_not_published",
                "Rows broken down by age, wealth, residence, or education are not published (totals only).",
                f"{sd.series_id}",
            )
            continue
        ref = row_ref(row)
        survey = sd.record["period_frequency"] == "survey"
        if survey and row["DATA_SOURCE_PRIORITY"] == "0":
            issues.skip(
                "not_preferred_survey",
                "Survey rows JME does not prefer for a country (DATA_SOURCE_PRIORITY 0) are not published.",
                ref,
            )
            continue
        geo = area_geo(row, iso3_m49, by_m49, aggregates)
        if geo is None:
            if row["REPORTING_LVL"] == "C":
                issues.warning("unmapped_area", "JME country code not in the geography table.", ref)
            else:
                issues.skip(
                    "aggregate_not_mapped",
                    "UNICEF regional groupings are not published until their membership is checked.",
                    row["REF_AREA"],
                )
            continue
        if geo["geo_type"] not in sd.record["allowed_geo_types"]:
            issues.error(
                "geo_type_not_allowed",
                "The series does not allow this type of geography.",
                f"{ref} ({geo['geo_type']})",
            )
            continue
        if row["UNIT_MULTIPLIER"] != "0":
            issues.error("unit_multiplier", "JME values are published with unit multiplier 0.", ref)
            continue
        try:
            period = parse_survey_period(row["TIME_PERIOD"]) if survey else parse_period(row["TIME_PERIOD"])
            if not survey and period["frequency"] != sd.record["period_frequency"]:
                raise ParseError(f"{period['frequency']} period in a {sd.record['period_frequency']} series")
            status = status_of(row["OBS_STATUS"], sd)
            value = parse_value(row["OBS_VALUE"])
            lower, upper = _bound(row["LOWER_BOUND"]), _bound(row["UPPER_BOUND"])
        except ParseError as exc:
            issues.error(
                "unreadable_row", "A JME row cannot be read under its series' rules.", f"{ref}: {exc}"
            )
            continue
        if value.censored:
            status = "censored"
        elif value.numeric_value is None:
            issues.error("empty_value", "A JME row has no value.", ref)
            continue
        if (lower is None) != (upper is None):
            issues.error("one_sided_bounds", "A JME row has one bound without the other.", ref)
            continue
        if lower is not None and sd.bounds is None:
            issues.error("bounds_without_type", "Bounds on a series that names no uncertainty type.", ref)
            continue
        x = value.numeric_value
        if lower is not None and upper is not None and x is not None and not lower <= x <= upper:
            issues.error("value_outside_bounds", "The value is outside its own bounds.", ref)
            continue
        identity = (sd.series_id, geo["geo_id"], period["period_id"])
        if identity in seen:
            issues.error("duplicate_observation", "Two rows give the same series, area, and period.", ref)
            continue
        seen.add(identity)
        out.observations.append(
            {
                "series_id": sd.series_id,
                "geo_id": geo["geo_id"],
                "period_id": period["period_id"],
                "dimensions": {},
                "source_release_id": source_release_id,
                "raw_value": value.raw_value,
                "numeric_value": x if status in NUMERIC_STATUSES else None,
                "status": status,
                "qualifier": {"comparator": value.comparator, "bound": value.bound}
                if value.censored
                else None,
                "flags": [row["OBS_STATUS"]] if row["OBS_STATUS"] else [],
                "lower_bound": lower,
                "upper_bound": upper,
                "uncertainty": None if lower is None else {"type": sd.bounds.type, "level": sd.bounds.level},  # type: ignore[union-attr]
                "source_row_ref": ref,
                "transformation_id": None,
            }
        )
        out.periods.setdefault(period["period_id"], period)
        out.geographies.setdefault(geo["geo_id"], geo)
        out.series.setdefault(sd.series_id, sd)
    return out
