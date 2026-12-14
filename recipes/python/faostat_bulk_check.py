"""Standalone FAOSTAT bulk-download and harmonisation check recipe (Python 3.12 stdlib only).

Independent of AgriNexus pipeline code: demonstrates how to discover a bulk ZIP from FAO's official
`datasets_E.json` catalogue, verify host and checksum, preserve observation flags and missing values
(missing is never zero), and strip the leading apostrophe on M49 area codes.

Credentials-free. Never calls the FAOSTAT API.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import re
import sys
import urllib.parse
import urllib.request
import zipfile
from collections import Counter
from pathlib import Path
from typing import Any

OFFICIAL_CATALOGUE_URL = "https://bulks-faostat.fao.org/production/datasets_E.json"
ALLOWED_HOST = "bulks-faostat.fao.org"
M49_DIGITS = re.compile(r"^\d{3}$")


def verify_https_host(url: str) -> None:
    """Refuse non-HTTPS URLs or unexpected hosts before making any network request."""
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != "https" or parsed.hostname != ALLOWED_HOST:
        raise ValueError(f"Refusing URL outside https://{ALLOWED_HOST}: {url}")


def load_catalogue(source: str) -> dict[str, Any]:
    """Read datasets_E.json from a local file path or the official FAO bulk host."""
    if source.startswith(("http://", "https://")):
        verify_https_host(source)
        with urllib.request.urlopen(source, timeout=30) as resp:  # noqa: S310
            return json.loads(resp.read().decode("utf-8"))
    return json.loads(Path(source).read_text(encoding="utf-8"))


def find_domain_entry(catalogue: dict[str, Any], domain: str) -> dict[str, str]:
    """Find a live domain record in datasets_E.json by DatasetCode (never invent URLs)."""
    datasets = catalogue.get("Datasets", {}).get("Dataset", [])
    target = domain.upper()
    for entry in datasets:
        if str(entry.get("DatasetCode", "")).upper() == target:
            url = str(entry.get("FileLocation", "")).strip()
            verify_https_host(url)
            return {
                "domain": target,
                "dataset_name": str(entry.get("DatasetName", "")),
                "date_update": str(entry.get("DateUpdate", ""))[:10],
                "file_location": url,
            }
    raise KeyError(f"Domain {target!r} not found in catalogue")


def read_zip_bytes(file_location: str, local_zip: str | None) -> bytes:
    """Read a local fixture/cached ZIP or download the official bulk ZIP over HTTPS."""
    if local_zip is not None:
        return Path(local_zip).read_bytes()
    verify_https_host(file_location)
    with urllib.request.urlopen(file_location, timeout=120) as resp:  # noqa: S310
        return resp.read()


def find_normalised_csv(zf: zipfile.ZipFile) -> str:
    """Locate the normalised CSV member safely, refusing path traversal."""
    for name in zf.namelist():
        if name.startswith("/") or ".." in Path(name).parts:
            raise ValueError(f"Unsafe ZIP member path: {name}")
        if name.endswith("All_Data_(Normalized).csv"):
            return name
    raise FileNotFoundError("No All_Data_(Normalized).csv member found in archive")


def run_check(
    *,
    catalogue_source: str,
    domain: str,
    local_zip: str | None,
    synthetic: bool,
) -> dict[str, Any]:
    catalogue = load_catalogue(catalogue_source)
    meta = find_domain_entry(catalogue, domain)
    raw_zip = read_zip_bytes(meta["file_location"], local_zip)
    zip_sha256 = hashlib.sha256(raw_zip).hexdigest()

    flag_counts: Counter[str] = Counter()
    area_to_m49: dict[str, str] = {}
    invalid_m49: list[str] = []
    total_rows = 0
    missing_values = 0
    zero_values = 0
    numeric_values = 0

    with zipfile.ZipFile(io.BytesIO(raw_zip)) as zf:
        member = find_normalised_csv(zf)
        with zf.open(member) as raw_csv:
            reader = csv.DictReader(io.TextIOWrapper(raw_csv, encoding="utf-8-sig", newline=""))
            for row in reader:
                total_rows += 1
                flag = (row.get("Flag") or "").strip() or "(empty)"
                flag_counts[flag] += 1

                # Strip FAOSTAT's leading apostrophe on M49 codes (e.g. "'854" -> "854").
                area_code = (row.get("Area Code") or "").strip()
                raw_m49 = (row.get("Area Code (M49)") or "").strip()
                clean_m49 = raw_m49[1:] if raw_m49.startswith("'") else raw_m49
                if M49_DIGITS.match(clean_m49):
                    area_to_m49[area_code] = clean_m49
                else:
                    invalid_m49.append(f"{area_code}:{raw_m49}")

                # Missing is never zero: empty strings stay missing, numeric 0 stays zero.
                raw_val = (row.get("Value") or "").strip()
                if raw_val == "":
                    missing_values += 1
                else:
                    try:
                        val = float(raw_val)
                    except ValueError:
                        # Censored thresholds such as "<2.5" are kept as text, not zero.
                        continue
                    numeric_values += 1
                    if val == 0.0:
                        zero_values += 1

    result: dict[str, Any] = {
        "recipe": "python-bulk-harmonise",
        "synthetic": synthetic,
        "domain": meta["domain"],
        "date_update": meta["date_update"],
        "catalogue_file_location": meta["file_location"],
        "zip_bytes": len(raw_zip),
        "zip_sha256": zip_sha256,
        "csv_member": member,
        "rows_total": total_rows,
        "rows_numeric": numeric_values,
        "rows_zero": zero_values,
        "rows_missing": missing_values,
        "rows_by_flag": dict(sorted(flag_counts.items())),
        "area_to_m49": dict(
            sorted(area_to_m49.items(), key=lambda kv: int(kv[0]) if kv[0].isdigit() else kv[0])
        ),
        "invalid_m49_count": len(invalid_m49),
    }
    if synthetic:
        result["note"] = "Synthetic fixture output - not real FAOSTAT statistics."
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="FAOSTAT bulk-download and harmonisation check recipe.")
    parser.add_argument(
        "--catalogue",
        default=OFFICIAL_CATALOGUE_URL,
        help="Path or official HTTPS URL to datasets_E.json (default: official FAO bulk catalogue).",
    )
    parser.add_argument("--domain", default="QCL", help="FAOSTAT domain code (default: QCL).")
    parser.add_argument(
        "--zip",
        dest="local_zip",
        default=None,
        help="Optional local bulk ZIP path (offline / CI fixture mode; skips network download).",
    )
    parser.add_argument(
        "--synthetic",
        action="store_true",
        help="Label output as synthetic (required when running on test fixtures).",
    )
    args = parser.parse_args(argv)
    summary = run_check(
        catalogue_source=args.catalogue,
        domain=args.domain,
        local_zip=args.local_zip,
        synthetic=args.synthetic,
    )
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
