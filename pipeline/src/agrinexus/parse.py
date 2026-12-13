"""Parsing of FAOSTAT values, flags, periods, and codes into contract fields (R-DATA-10, P-PL-03).

Ported from Zero Hunger Explorer ``pipelines/common.py`` (parse_statistical_value) and
``pipelines/transformation/prepare.py`` (parse_period, FAOSTAT_FLAG_MAP, clean_m49) at 57f67c3, and
AgriWorld ``pipelines/agriworld_pipeline/transformation/harmonise.py`` (FLAG_STATUS) at ee36c4a.

Fixes over upstream:
- Months end on their real last day (Zero Hunger used day 28 for every month).
- Unknown and empty flags are errors to report, never defaulted (Zero Hunger defaulted unknown codes).
- A value-carrying flag on an empty cell gives ``missing``, never 0; a missing-value flag on a number
  is reported as a conflict instead of silently trusting either side.
- Censored values keep their published string and a qualifier; no invented lower bound of 0
  (Zero Hunger set ``bound_lower = 0.0`` for every ``<`` value).
"""

from __future__ import annotations

import calendar
import math
import re
from dataclasses import dataclass
from typing import Any

# FAOSTAT observation flags (as listed in each archive's Flags.csv) → contract status.
# Flags are always kept as published; the status only says how the value may be used.
FLAG_STATUS: dict[str, str] = {
    "A": "observed",  # Official figure
    "X": "observed",  # Figure from external organization
    "T": "observed",  # Unofficial figure (AgriWorld mapped it to "unflagged"; it is a published value)
    "B": "observed",  # Time series break: the value stands, comparisons across the break need care
    "U": "observed",  # Low reliability: kept with its flag for display and caveats
    "E": "estimated",  # Estimated value
    "I": "imputed",  # Value imputed by a receiving agency
    "F": "modelled",  # Forecast value (D-09: kept, excluded from rankings by default)
    "P": "provisional",  # Provisional value
    "Q": "suppressed",  # Missing value; suppressed
    "O": "missing",  # Missing value
    "L": "missing",  # Missing value; data exist but were not collected
    "M": "not_applicable",  # Missing value; data cannot exist
}
MISSING_FLAG_STATUSES = frozenset({"suppressed", "missing", "not_applicable"})
EMPTY_TOKENS = frozenset({"", "..", "-", "na", "n/a", "nan", "null", "none"})

_NUMBER = re.compile(r"^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$")
_CENSORED = re.compile(r"^(<=|>=|<|>)\s*(\d+(?:\.\d+)?)$")


class ParseError(ValueError):
    """A value, flag, or period cannot be read. The caller reports it; nothing is guessed."""


@dataclass(frozen=True)
class ParsedValue:
    raw_value: str | None
    numeric_value: float | None
    comparator: str | None = None
    bound: float | None = None

    @property
    def censored(self) -> bool:
        return self.comparator is not None


def parse_value(raw: Any) -> ParsedValue:
    """Read one published value. Exact zero stays 0; empty stays None; ``<2.5`` stays a string."""
    if raw is None or (isinstance(raw, float) and math.isnan(raw)):
        return ParsedValue(None, None)
    s = str(raw).strip()
    if s.lower() in EMPTY_TOKENS:
        return ParsedValue(None, None)
    if _NUMBER.match(s):
        x = float(s)
        if not math.isfinite(x):
            raise ParseError(f"non-finite value {s!r}")
        return ParsedValue(s, x)
    m = _CENSORED.match(s)
    if m:
        return ParsedValue(s, None, m.group(1), float(m.group(2)))
    raise ParseError(f"unreadable value {s!r}")


def status_for(flag: str | None, value: ParsedValue) -> str:
    """Contract status from a FAOSTAT flag and a parsed value.

    Raises :class:`ParseError` for an unknown or empty flag, or a missing-value flag on a number.
    """
    code = (flag or "").strip()
    if code not in FLAG_STATUS:
        raise ParseError(f"unknown flag {code!r}" if code else "empty flag")
    if value.censored:
        return "censored"
    status = FLAG_STATUS[code]
    if status in MISSING_FLAG_STATUSES:
        if value.numeric_value is not None:
            raise ParseError(f"flag {code} marks a missing value but the cell holds {value.raw_value!r}")
        return status
    return status if value.numeric_value is not None else "missing"


def value_fields(raw: Any, flag: str | None) -> dict[str, Any]:
    """Contract ``ValueFields`` (schemas/common.schema.json) for one FAOSTAT cell."""
    v = parse_value(raw)
    status = status_for(flag, v)
    code = (flag or "").strip()
    return {
        "raw_value": v.raw_value,
        "numeric_value": v.numeric_value
        if status not in MISSING_FLAG_STATUSES | {"censored", "missing"}
        else None,
        "status": status,
        "qualifier": {"comparator": v.comparator, "bound": v.bound} if v.censored else None,
        "flags": [code],
    }


_M49_VARIANT = re.compile(r"^\d{3}\.\d{2,4}$")
# SDGB (2026-12-09) lists FAO Major Fishing Areas for SDG 14.4.1 with five-digit FAO codes in the M49
# column ('99018' to '99032'). They are not M49 codes: kept unchanged and treated like a regional variant,
# so only an aggregate may carry one (their area codes are above 5000, so they are aggregates).
_FAO_PSEUDO_M49 = re.compile(r"^99\d{3}$")


def clean_m49(raw: Any) -> str | None:
    """FAOSTAT writes M49 codes with a leading apostrophe (``'004``). Returns 3 digits or None.

    Some area lists (RFN, 2026-07-30) also carry regional variants such as ``'002.03`` for "Africa
    (excluding intra-trade)". They are returned unchanged; :func:`is_m49_variant` tells them apart, and
    the geography table accepts them only on aggregates, which never carry an M49 code (D-22).
    """
    s = str(raw if raw is not None else "").strip().lstrip("'").strip()
    if not s:
        return None
    if _M49_VARIANT.match(s) or _FAO_PSEUDO_M49.match(s):
        return s
    if not s.isdigit() or len(s) > 3:
        raise ParseError(f"unreadable M49 code {raw!r}")
    return s.zfill(3)


def is_m49_variant(m49: str | None) -> bool:
    return m49 is not None and bool(_M49_VARIANT.match(m49) or _FAO_PSEUDO_M49.match(m49))


def clean_code(raw: Any) -> str | None:
    """Item codes such as CPC (``'01371``) also carry an apostrophe; keep leading zeros."""
    s = str(raw if raw is not None else "").strip().lstrip("'").strip()
    return s or None


_YEAR = re.compile(r"^(\d{4})$")
_RANGE = re.compile(r"^(\d{4})-(\d{4})$")
_MONTH = re.compile(r"^(\d{4})-(\d{2})$")


def parse_period(year: Any, year_code: Any = None) -> dict[str, Any]:
    """Contract ``Period`` for a FAOSTAT ``Year`` cell (``2024``, ``2000-2002``, ``2024-03``).

    ``year_code`` is checked for consistency when given (FAOSTAT writes ``20002002`` for ``2000-2002``).
    """
    s = str(year).strip()
    if m := _YEAR.match(s):
        y = int(m.group(1))
        period = _period(s, f"{y:04d}-01-01", f"{y:04d}-12-31", "annual", "calendar_year", None)
        expected_code = s
    elif m := _RANGE.match(s):
        a, b = int(m.group(1)), int(m.group(2))
        if b <= a:
            raise ParseError(f"period {s!r} ends before it starts")
        period = _period(s, f"{a:04d}-01-01", f"{b:04d}-12-31", "multi_year", "mid_year", b - a + 1)
        period["label"] = {"en": f"{a}\u2013{b}", "fr": f"{a}\u2013{b}"}
        expected_code = f"{a}{b}"
    elif m := _MONTH.match(s):
        y, mo = int(m.group(1)), int(m.group(2))
        if not 1 <= mo <= 12:
            raise ParseError(f"period {s!r} has no month {mo}")
        last = calendar.monthrange(y, mo)[1]
        period = _period(
            s, f"{y:04d}-{mo:02d}-01", f"{y:04d}-{mo:02d}-{last:02d}", "monthly", "not_applicable", None
        )
        expected_code = None
    else:
        raise ParseError(f"unreadable period {s!r}")
    if year_code is not None and expected_code is not None and str(year_code).strip() != expected_code:
        raise ParseError(f"year code {year_code!r} does not match period {s!r}")
    return period


_CENSUS_SPLIT = re.compile(r"^(\d{4})/(\d{2})$")
FIRST_MONTH_CODE = 7001  # FAOSTAT Months Code: 7001 January ... 7012 December (CP)


def parse_census_period(census_year: Any, census_year_code: Any = None) -> dict[str, Any]:
    """Contract ``Period`` for a WCAD ``Census Year`` (M2-03): ``1996``, ``1985/86``, or ``2004-2008``.

    A census is one enumeration, never an annual series or a multi-year average: the frequency is
    ``census_round``, there is no window, and the id says ``census`` so that no census year is ever
    matched with an annual value of the same year by its label. A split year (``1985/86``) is an
    agricultural year spanning two calendar years; a range (``2004-2008``) is a census carried out over
    several years. ``census_year_code`` is checked when given (``198586``, ``20042008``).
    """
    s = str(census_year).strip()
    if m := _YEAR.match(s):
        y = int(m.group(1))
        start, end, calendar_kind, label, code = y, y, "gregorian", s, s
        pid = f"census-{y}"
    elif m := _CENSUS_SPLIT.match(s):
        a, b2 = int(m.group(1)), int(m.group(2))
        b = a - a % 100 + b2 + (100 if b2 < a % 100 else 0)
        if b != a + 1:
            raise ParseError(f"census year {s!r} is not two consecutive years")
        start, end, calendar_kind, label, code = a, b, "split_year", s, f"{a}{b2:02d}"
        pid = f"census-{a}-{b2:02d}"
    elif m := _RANGE.match(s):
        a, b = int(m.group(1)), int(m.group(2))
        if b <= a:
            raise ParseError(f"census period {s!r} ends before it starts")
        start, end, calendar_kind, label, code = a, b, "gregorian", f"{a}\u2013{b}", f"{a}{b}"
        pid = f"census-{a}-{b}"
    else:
        raise ParseError(f"unreadable census year {s!r}")
    if census_year_code is not None and str(census_year_code).strip() != code:
        raise ParseError(f"census year code {census_year_code!r} does not match {s!r}")
    period = _period(pid, f"{start:04d}-01-01", f"{end:04d}-12-31", "census_round", "not_applicable", None)
    period["calendar"] = calendar_kind
    period["label"] = {"en": label, "fr": label}
    return period


def parse_month_period(year: Any, months_code: Any, year_code: Any = None) -> dict[str, Any]:
    """Contract ``Period`` for a CP row: ``Year`` 2024 and ``Months Code`` 7003 give ``2024-03``."""
    y = str(year).strip()
    if not _YEAR.match(y):
        raise ParseError(f"unreadable year {y!r}")
    code = str(months_code).strip()
    if not code.isdigit() or not FIRST_MONTH_CODE <= int(code) <= FIRST_MONTH_CODE + 11:
        raise ParseError(f"months code {code!r} is not a calendar month (7001 to 7012)")
    if year_code is not None and str(year_code).strip() != y:
        raise ParseError(f"year code {year_code!r} does not match year {y!r}")
    return parse_period(f"{y}-{int(code) - FIRST_MONTH_CODE + 1:02d}")


def parse_meteorological_year(year: Any, months_code: Any, year_code: Any) -> dict[str, Any]:
    """FAOSTAT ET item 7020 runs from December of the previous year through November."""
    end = str(year).strip()
    if not _YEAR.fullmatch(end) or int(end) < 2 or clean_code(year_code) != end:
        raise ParseError(f"unreadable meteorological year {year!r} with year code {year_code!r}")
    if clean_code(months_code) != "7020":
        raise ParseError(f"months code {months_code!r} is not the meteorological year (7020)")
    period = _period(f"met-{end}", f"{int(end) - 1:04d}-12-01", f"{end}-11-30", "annual", "end_year", None)
    period["calendar"] = "meteorological_year"
    period["label"] = {"en": f"{end} (Dec to Nov)", "fr": f"{end} (déc. à nov.)"}
    return period


def _period(
    pid: str, start: str, end: str, frequency: str, policy: str, window: int | None
) -> dict[str, Any]:
    return {
        "period_id": pid,
        "start": start,
        "end": end,
        "frequency": frequency,
        "label": {"en": pid, "fr": pid},
        "reference_year_policy": policy,
        "window_years": window,
        "calendar": "gregorian",
        "season": None,
    }


_SURVEY = re.compile(r"^(\d{4})(?:-(\d{2}))?$")
_MONTHS_EN = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]  # fmt: skip
_MONTHS_FR = [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
]  # fmt: skip


def _de(word: str) -> str:
    """French "de" before a word, elided before a vowel with the typographic apostrophe (d\u2019avril)."""
    return f"d\u2019{word}" if word[0] in "aeiou" else f"de {word}"


def parse_survey_period(time_period: Any) -> dict[str, Any]:
    """Contract ``Period`` for a survey's reference time (M2-05): ``2021`` or ``2021-10``.

    One identity per published year or month, in its own namespace (``survey-2021``, ``survey-2021-10``),
    so a survey year is never the same period as an annual estimate for that year. The reference time is
    the survey's (JME: the middle of fieldwork), so the reference year policy is ``survey_fieldwork``.
    """
    s = str(time_period).strip()
    m = _SURVEY.match(s)
    if not m:
        raise ParseError(f"unreadable survey period {s!r}")
    y = int(m.group(1))
    if m.group(2) is None:
        period = _period(
            f"survey-{y}", f"{y:04d}-01-01", f"{y:04d}-12-31", "survey", "survey_fieldwork", None
        )
        period["label"] = {"en": f"{y} survey", "fr": f"enquête {y}"}
        return period
    mo = int(m.group(2))
    if not 1 <= mo <= 12:
        raise ParseError(f"survey period {s!r} has no month {mo}")
    last = calendar.monthrange(y, mo)[1]
    period = _period(
        f"survey-{y}-{mo:02d}",
        f"{y:04d}-{mo:02d}-01",
        f"{y:04d}-{mo:02d}-{last:02d}",
        "survey",
        "survey_fieldwork",
        None,
    )
    period["label"] = {
        "en": f"{_MONTHS_EN[mo - 1]} {y} survey",
        "fr": f"enquête {_de(_MONTHS_FR[mo - 1])} {y}",
    }
    return period
