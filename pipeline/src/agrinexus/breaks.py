"""Fixed-scale legend classes computed by the release builder (M3-01, ADR 0005 remedy 1).

A port of ``src/core/statistics/breaks.ts`` (``quantile``, ``niceRound``, ``sequentialBreaks``,
``divergingBreaks``) and of the fixed-scale branch of ``mapClasses`` in ``src/ui/indicator/model.ts``.
The app uses these breaks for the fixed scale instead of computing them from every shard, so the two
implementations must agree bit for bit: ``tests/vectors/breaks.json`` is checked by both test suites,
and every series of a release can be checked against the TypeScript code
(``tests/unit/data/release-breaks.test.ts``).

JavaScript arithmetic is reproduced where Python differs: ``Math.round`` rounds halves towards
positive infinity, and ``Number.prototype.toFixed`` rounds the exact binary value half up.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping
from decimal import ROUND_HALF_UP, Decimal, localcontext
from typing import Any

from agrinexus.contracts import NUMERIC_STATUSES

#: Classes of a sequential map scale; ``MAX_CLASSES`` in ``src/geo/palette.ts``.
MAX_CLASSES = 5
#: Classes on each side of the neutral class of a diverging scale; ``DIVERGING_ARM_CLASSES``.
DIVERGING_ARM_CLASSES = 2
#: Geography types drawn on the map and used for breaks; ``MAP_TYPES`` in ``src/ui/indicator/model.ts``.
MAP_TYPES = frozenset({"country", "territory", "historical"})
#: Identifies this rule in the release, so the app can refuse breaks made by another one.
METHOD = "agrinexus.fixed-classes/1"


def js_round(x: float) -> float:
    """``Math.round``: the nearest integer, halves towards positive infinity."""
    f = math.floor(x)
    return float(f + 1 if x - f >= 0.5 else f)


def to_fixed(x: float, digits: int) -> float:
    """``+x.toFixed(digits)`` for finite ``x`` below 1e21: the exact value rounded half up."""
    with localcontext() as ctx:
        ctx.prec = 80
        q = Decimal(x).quantize(Decimal(1).scaleb(-digits), rounding=ROUND_HALF_UP)
    return float(q)


def quantile(sorted_values: list[float], q: float) -> float:
    """Linear-interpolation quantile (type 7) of an ascending list."""
    if not sorted_values:
        raise ValueError("quantile of an empty list")
    pos = (len(sorted_values) - 1) * q
    lo = math.floor(pos)
    hi = math.ceil(pos)
    a = sorted_values[lo]
    b = sorted_values[hi]
    return a if lo == hi else a + (b - a) * (pos - lo)


def nice_round(x: float, sig: int = 2) -> float:
    """Round to ``sig`` significant figures, by a non-negative power of ten only."""
    if x == 0 or not math.isfinite(x):
        return x
    mag = math.floor(math.log10(abs(x)))
    e = sig - 1 - mag
    if e >= 0:
        f = float(10**e)
        return js_round(x * f) / f
    d = float(10**-e)
    return js_round(x / d) * d


def sequential_breaks(values: Iterable[float], classes: int = 7) -> list[float]:
    """Up to ``classes - 1`` strictly increasing thresholds from quantiles, none at or below the minimum."""
    vals = sorted(v for v in values if math.isfinite(v))
    if len(vals) < 2:
        return []
    lo = vals[0]
    out: list[float] = []
    for i in range(1, classes):
        b = nice_round(quantile(vals, i / classes))
        if b > lo and (not out or b > out[-1]):
            out.append(b)
    return out


def diverging_breaks(values: Iterable[float], arm_classes: int = 3) -> list[float]:
    """Symmetric breaks around a neutral class that straddles zero."""
    vals = sorted(abs(v) for v in values if math.isfinite(v))
    if not vals:
        return [0.0]
    m = nice_round(quantile(vals, 0.98), 1) or 1.0
    step = (2 * m) / (2 * arm_classes - 1)
    pos = [to_fixed(step / 2 + step * i, 10) for i in range(arm_classes)]
    return [*(-p for p in reversed(pos)), *pos]


def fixed_classes(
    observations: Iterable[Mapping[str, Any]], geo_types: Mapping[str, str], *, zero_centred: bool = False
) -> dict[str, Any] | None:
    """The fixed-scale classes of one series over every period, or None when nothing has a number.

    Values are the numbers of observations whose status yields one and whose geography is drawn on the
    map; aggregates never set the scale. Mixed signs and temperature anomalies use a diverging scale.
    """
    values = [
        float(o["numeric_value"])
        for o in observations
        if o.get("status") in NUMERIC_STATUSES
        and isinstance(o.get("numeric_value"), int | float)
        and not isinstance(o.get("numeric_value"), bool)
        and math.isfinite(o["numeric_value"])
        and geo_types.get(o["geo_id"]) in MAP_TYPES
    ]
    if not values:
        return None
    lo, hi = min(values), max(values)
    diverging = zero_centred or lo < 0 < hi
    breaks = (
        diverging_breaks(values, DIVERGING_ARM_CLASSES)
        if diverging
        else sequential_breaks(values, MAX_CLASSES)
    )
    return {
        "method": METHOD,
        "max_classes": MAX_CLASSES,
        "diverging_arm_classes": DIVERGING_ARM_CLASSES,
        "breaks": breaks,
        "min": lo,
        "max": hi,
        "diverging": diverging,
        "values": len(values),
    }
