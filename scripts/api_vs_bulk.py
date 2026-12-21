#!/usr/bin/env python3
"""Compare the API's data samples (probe_data_*.json) with the bulk archives, row by row.

The probe asks the API for one area, item, and candidate element of a registered series
(`agrinexus fetch faostat --api --probe`). This script reads the same series from the fetched bulk archive and
compares every row the API returned: the raw value string (so a censored `<2.5` must match exactly), the flag,
and the unit, for each period. The API's rows carry their own element, item, and area codes, so the comparison
is in the codes the response states, not in the codes the query used. Nothing is resolved silently.

    uv run --project pipeline python scripts/api_vs_bulk.py --probe DIR [--out FILE]
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "pipeline" / "src"))

from agrinexus.api_gate import gate
from agrinexus.faostat_api import CodeMapping
from agrinexus.reconcile import SourceRow, reconcile_api

DATA = REPO / "data" / "raw" / "faostat"


def period_columns(dsd: list[dict[str, object]]) -> list[str]:
    """The columns that fix the period (year, month, census round, source): one per remaining dimension, as the
    response itself declares them; the code column when the dimension has one, else its label column."""
    skip = {"area", "item", "element", "unit", "value", "flag", None}
    by_dim: dict[str, str] = {}
    for d in dsd:
        dim = d.get("dimension_id")
        if dim in skip:
            continue
        if str(dim) not in by_dim or d.get("type") == "code":
            by_dim[str(dim)] = str(d["key"])
    return list(by_dim.values())


def api_rows(path: Path) -> tuple[list[SourceRow], list[str]]:
    body = json.loads(path.read_text(encoding="utf-8"))
    cols = period_columns(body["metadata"]["dsd"])
    rows = [
        SourceRow(
            area=str(r["Area Code"]).strip(),
            item=str(r["Item Code"]).strip() if "Item Code" in r else "",
            element=str(r["Element Code"]).strip(),
            period="|".join(str(r.get(c, "")).strip() for c in cols),
            value=(str(r["Value"]) if r.get("Value") not in (None, "") else None),
            flag=(str(r["Flag"]) if r.get("Flag") not in (None, "") else None),
            unit=(str(r["Unit"]) if r.get("Unit") not in (None, "") else None),
        )
        for r in body["data"]
    ]
    return rows, cols


def bulk_rows(
    domain: str, area: str, item: str, element: str, cols: list[str]
) -> list[SourceRow]:
    import polars as pl

    archives = sorted((DATA / domain).glob("*/*.zip"))
    with zipfile.ZipFile(archives[-1]) as z:
        name = next(n for n in z.namelist() if n.endswith("(Normalized).csv"))
        raw = z.read(name)
    df = pl.read_csv(io.BytesIO(raw), infer_schema_length=0, encoding="utf8-lossy")
    item_col = "Item Code" if "Item Code" in df.columns else None
    cond = (pl.col("Area Code").str.strip_chars() == area) & (
        pl.col("Element Code").str.strip_chars() == element
    )
    if item_col:
        cond = cond & (pl.col(item_col).str.strip_chars() == item)
    lower = {c.lower(): c for c in df.columns}
    use = [lower[c.lower()] for c in cols]
    out = []
    for r in df.filter(cond).iter_rows(named=True):
        out.append(
            SourceRow(
                area=r["Area Code"].strip(),
                item=(r[item_col].strip() if item_col else ""),
                element=r["Element Code"].strip(),
                period="|".join((r[c] or "").strip() for c in use),
                value=(r["Value"] or None),
                flag=(r.get("Flag") or None),
                unit=(r.get("Unit") or None),
            )
        )
    return out


def summary(report: list[dict[str, object]]) -> str:
    """A short Markdown summary for the job summary. Mismatches are listed, never resolved (ADR 0007)."""
    if not report:
        return "### FAOSTAT API samples against the bulk archives\n- No API data sample was fetched."
    rows = sum(int(r.get("api_rows", 0)) for r in report)
    bad = [r for r in report if not r["ok"]]
    lines = [
        "### FAOSTAT API samples against the bulk archives",
        (
            f"- {len(report)} samples, {rows} API rows compared with the bulk rows (value, flag, unit, period): "
            f"**{sum(int(r.get('mismatch_count', 0)) for r in report)} mismatches**."
        ),
    ]
    for r in bad:
        lines.append(
            f"- `{r['file']}`: {r.get('mismatch_count', 0)} mismatches; first: `{r.get('mismatches', [])[:1]}`"
        )
    if bad:
        lines.append(
            "- Each mismatch is a QA error for the owner; none is resolved here."
        )
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument("--probe", type=Path, required=True)
    ap.add_argument("--out", type=Path)
    ap.add_argument(
        "--markdown",
        action="store_true",
        help="print a short Markdown summary (job summary)",
    )
    ap.add_argument(
        "--gate",
        action="store_true",
        help="apply the ADR 0007 rule: exit 1 on a mismatch in a verified entry (warning for a candidate)",
    )
    args = ap.parse_args(argv)
    report = []
    queries: dict[str, str] = {}
    receipts = args.probe / "receipts.jsonl"
    if receipts.is_file():
        for line in receipts.read_text(encoding="utf-8").splitlines():
            r = json.loads(line)
            queries[r["file"]] = r["query"]
    for path in sorted(args.probe.glob("probe_data_*.json")):
        domain = path.name.split("_")[2]
        api, cols = api_rows(path)
        if not api:
            report.append(
                {
                    "file": path.name,
                    "api_rows": 0,
                    "ok": False,
                    "note": "the API returned no rows",
                }
            )
            continue
        codes = {(r.area, r.item, r.element) for r in api}
        bulk: list[SourceRow] = []
        for area, item, element in sorted(codes):
            bulk.extend(bulk_rows(domain, area, item, element, cols))
        result = reconcile_api(
            bulk, api, seed=20261221, per_stratum=10**9
        )  # every bulk row of the series
        extra = sorted({r.period for r in api} - {r.period for r in bulk})
        report.append(
            {
                "file": path.name,
                "domain": domain,
                "query": queries.get(path.name),
                "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                "codes_returned": sorted(codes),
                "api_rows": len(api),
                "bulk_rows": len(bulk),
                "checked": result["checked"],
                "mismatches": result["mismatches"][:5],
                "mismatch_count": len(result["mismatches"]),
                "api_periods_absent_from_bulk": extra[:5],
                "ok": result["ok"] and not extra,
            }
        )
    text = json.dumps(
        {"files": report, "all_ok": all(r["ok"] for r in report)},
        indent=1,
        ensure_ascii=False,
        default=str,
    )
    if args.markdown:
        print(summary(report))
    else:
        print(text)
    if args.out:
        args.out.write_text(text + "\n", encoding="utf-8")
    if not args.gate:
        return 0
    return apply_gate(report, args.probe)


def edition_dates(probe: Path) -> tuple[dict[str, str], dict[str, str]]:
    """API edition dates (from a probe domain list that states them) and bulk dates (archive receipts)."""
    api: dict[str, str] = {}
    # The API's domain catalogue, saved on every fetch-api run, states each domain's `date_update` (read from
    # the 21 December 2026 artefact: QCL 2025-12-31, as its bulk archive).
    for path in probe.glob("groupsanddomains_en.json"):
        body = json.loads(path.read_text(encoding="utf-8"))
        for d in body.get("data", []) if isinstance(body, dict) else []:
            code, date = d.get("domain_code"), d.get("date_update")
            if code and date:
                api[str(code)] = str(date)
    bulk: dict[str, str] = {}
    for receipt in DATA.glob("*/*/receipt.json"):
        r = json.loads(receipt.read_text(encoding="utf-8"))
        if r.get("catalogue_date_update"):
            bulk[receipt.parent.parent.name] = str(r["catalogue_date_update"])
    return api, bulk


def apply_gate(report: list[dict[str, object]], probe: Path) -> int:
    status_file = probe / "status.json"
    status = (
        json.loads(status_file.read_text(encoding="utf-8"))
        if status_file.is_file()
        else {}
    )
    api_dates, bulk_dates = edition_dates(probe)
    result = gate(
        report,
        verified=CodeMapping.load().verified_elements,
        api_state=status.get("state", "available"),
        api_reason=status.get("reason", ""),
        api_dates=api_dates,
        bulk_dates=bulk_dates,
    )
    if result.state == "unavailable":
        print(
            f"api_status: unavailable ({result.reason}); no comparison ran",
            file=sys.stderr,
        )
    for line in result.skipped:
        print(f"SKIPPED: {line}", file=sys.stderr)
    for line in result.warnings:
        print(f"WARNING: {line}", file=sys.stderr)
    for line in result.errors:
        print(f"ERROR: {line}", file=sys.stderr)
    return 0 if result.ok else 1


if __name__ == "__main__":
    sys.exit(main())
