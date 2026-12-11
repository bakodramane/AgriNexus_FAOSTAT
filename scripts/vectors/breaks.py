"""Writes tests/vectors/breaks.json: inputs and the release builder's outputs for the legend breaks.

Run with `uv run --project pipeline python scripts/vectors/breaks.py`. The TypeScript suite
(tests/unit/core/breaks-vectors.test.ts) and the pipeline suite (pipeline/tests/test_breaks.py) both
check these outputs, so a change on either side that alters a break fails one of them (M3-01).
"""

import json
import random
from pathlib import Path

from agrinexus import breaks

OUT = Path(__file__).resolve().parents[2] / "tests" / "vectors" / "breaks.json"
rng = random.Random(20261211)

round_inputs = [12345, 987654, 0.000123456, 45678.9, 1234567, 33333, 77777777, 0.5, 2.5, -2.5, 0.15, 0.25,
                1.05, 950, 9500, 99999, 1e-7, 3.456e-5, 6.02e23, 1e21, 0.999, 1000, 100, 10, 1, 0.1, 0.01,
                0.001, 1e-4, 1e-5, 0.00095, 149999.99, 0.0000123]
round_inputs += [rng.uniform(-1, 1) * 10 ** rng.randint(-8, 12) for _ in range(300)]

sets = {
    "one_to_hundred": [float(i) for i in range(1, 101)],
    "zeros_then_spread": [0, 0, 0, 1, 5, 10, 50, 100, 1000],
    "single": [5],
    "empty": [],
    "with_negatives": [-3, -1, 0, 2, 4],
    "diverging_wide": [-10, -5, -1, 1, 5, 10, 20],
    "tiny_shares": [rng.uniform(0, 0.002) for _ in range(150)],
    "percent": [round(rng.uniform(0, 60), 1) for _ in range(190)],
}
for k in range(40):
    sets[f"lognormal_{k}"] = [rng.lognormvariate(rng.uniform(0, 12), rng.uniform(0.5, 3)) for _ in range(rng.randint(2, 250))]
for k in range(20):
    sets[f"signed_{k}"] = [rng.gauss(rng.uniform(-5, 5), 10 ** rng.uniform(-3, 6)) for _ in range(rng.randint(3, 150))]
for k in range(10):
    sets[f"integers_{k}"] = [float(rng.randint(0, 10 ** rng.randint(1, 9))) for _ in range(rng.randint(2, 120))]

doc = {
    "description": "Legend break vectors (M3-01). Inputs and the outputs of pipeline/src/agrinexus/breaks.py; src/core/statistics/breaks.ts must give the same numbers bit for bit. Synthetic inputs, not statistics.",
    "nice_round": [{"x": x, "sig": s, "out": breaks.nice_round(x, s)} for x in round_inputs for s in (1, 2)],
    "sets": [
        {
            "name": n,
            "values": v,
            "sequential": {str(c): breaks.sequential_breaks(v, c) for c in (5, 7)},
            "diverging": {str(a): breaks.diverging_breaks(v, a) for a in (2, 3)},
        }
        for n, v in sets.items()
    ],
}
OUT.write_text(json.dumps(doc, indent=None, separators=(",", ":")) + "\n", encoding="utf-8")
print(OUT, OUT.stat().st_size)
