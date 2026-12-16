"""The change log of a data release against the last approved one (M6-06).

Counts, coverage, and vintages come from the two manifests; revisions compare the shards value by value
for the same key (series, area, period, dimensions). Without the previous release's shards, revisions are
reported as not compared. Without a previous release, nothing is called added or removed.
"""

from __future__ import annotations

import json
from collections import defaultdict
from collections.abc import Mapping
from pathlib import Path
from typing import Any

SAMPLE_CAP = 20
LIST_CAP = 50
# A change in one of these is a revision of the value; in the others, of its annotation. The source
# release and row reference differ between any two vintages and are not compared.
VALUE_FIELDS = ("raw_value", "numeric_value", "status", "comparator", "bound", "lower_bound", "upper_bound")
NOTE_FIELDS = ("flags", "uncertainty_type", "uncertainty_level", "transformation_id")
COVERAGE_FIELDS = ("observations", "geographies", "periods", "first_period", "last_period")

Rows = dict[tuple[str, str, str], dict[str, Any]]


def _load(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _series_domains(release_dir: Path | None, manifest: Mapping[str, Any]) -> dict[str, str]:
    """``{series_id: domain}`` from the catalogue, or from the identifiers when only a manifest is given."""
    ids = [c["series_id"] for c in manifest["coverage"]]
    if release_dir is not None:
        doc = _load(release_dir / "catalogue" / "series.json")
        rows = doc if isinstance(doc, list) else doc["series"]
        found = {s["series_id"]: str(s.get("domain")) for s in rows}
        return {i: found.get(i, "unknown") for i in ids}
    return {i: (i.split(".")[1].upper() if i.count(".") >= 2 else "unknown") for i in ids}


def _rows(release_dir: Path, shards: list[Mapping[str, Any]]) -> Rows:
    out: Rows = {}
    for shard in shards:
        doc = _load(release_dir / shard["path"])
        columns = doc["columns"]
        for values in doc["rows"]:
            row = dict(zip(columns, values, strict=True))
            key = (row["geo_id"], row["period_id"], json.dumps(row.get("dimensions") or {}, sort_keys=True))
            out[key] = row
    return out


def _by_series(manifest: Mapping[str, Any]) -> dict[str, list[Mapping[str, Any]]]:
    out: dict[str, list[Mapping[str, Any]]] = defaultdict(list)
    for shard in manifest["shards"]:
        out[shard["series_id"]].append(shard)
    return out


def _sample(series_id: str, key: tuple[str, str, str], was: Mapping, now: Mapping) -> dict[str, Any]:
    keep = ("raw_value", "status", "flags")
    return {
        "series_id": series_id,
        "geo_id": key[0],
        "period_id": key[1],
        "before": {f: was.get(f) for f in keep},
        "after": {f: now.get(f) for f in keep},
    }


def _revisions(new: tuple[Path, Mapping], old: tuple[Path, Mapping], common: list[str]) -> dict[str, Any]:
    totals = {"values_changed": 0, "annotations_changed": 0, "keys_added": 0, "keys_removed": 0}
    per_series: dict[str, dict[str, int]] = {}
    samples: list[dict[str, Any]] = []
    new_shards, old_shards = _by_series(new[1]), _by_series(old[1])
    for sid in common:
        a, b = _rows(old[0], old_shards[sid]), _rows(new[0], new_shards[sid])
        counts = dict.fromkeys(totals, 0)
        counts["keys_added"], counts["keys_removed"] = len(b.keys() - a.keys()), len(a.keys() - b.keys())
        for key in sorted(a.keys() & b.keys()):
            was, now = a[key], b[key]
            if any(was.get(f) != now.get(f) for f in VALUE_FIELDS):
                counts["values_changed"] += 1
                if len(samples) < SAMPLE_CAP:
                    samples.append(_sample(sid, key, was, now))
            elif any(was.get(f) != now.get(f) for f in NOTE_FIELDS):
                counts["annotations_changed"] += 1
        if any(counts.values()):
            per_series[sid] = counts
            for name, n in counts.items():
                totals[name] += n
    return {
        "compared": True,
        "series_compared": len(common),
        **totals,
        "by_series": per_series,
        "samples": samples,
        "sample_cap": SAMPLE_CAP,
    }


def _conflicts(release_dir: Path) -> dict[str, Any]:
    report = _load(release_dir / "validation.json")
    recon = report.get("reconciliation") or {}
    derived = report.get("derived_check") or {}
    mismatches = recon.get("mismatches")
    return {
        "qa_errors": sum(e.get("count", 1) for e in report.get("errors") or []),
        "qa_warnings": {w["code"]: w["count"] for w in report.get("warnings") or []},
        "reconciliation_sampled": recon.get("sample_size"),
        "reconciliation_mismatches": len(mismatches) if isinstance(mismatches, list) else mismatches,
        "derived_checked": derived.get("checked"),
        "derived_mismatches": derived.get("mismatches"),
    }


def diff(
    new_dir: Path,
    previous: Path | None = None,
    *,
    previous_label: str | None = None,
    package: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """``previous`` is a release directory, or a manifest file alone, or ``None``."""
    manifest = _load(new_dir / "manifest.json")
    domains = _series_domains(new_dir, manifest)
    coverage = {c["series_id"]: c for c in manifest["coverage"]}
    by_domain: dict[str, dict[str, int]] = defaultdict(lambda: {"series": 0, "rows": 0})
    for sid, c in coverage.items():
        by_domain[domains[sid]]["series"] += 1
        by_domain[domains[sid]]["rows"] += c["observations"]

    out: dict[str, Any] = {
        "release_id": manifest["release_id"],
        "previous": None,
        "compared": False,
        "reason": "No published data release or earlier manifest was given to this run, so nothing is "
        "compared: no series is called added, removed, or revised.",
        "package": dict(package) if package else None,
        "totals": {"series": len(coverage), "rows": sum(c["observations"] for c in coverage.values())},
        "domains": {d: by_domain[d] for d in sorted(by_domain)},
        "series": {sid: {k: coverage[sid][k] for k in COVERAGE_FIELDS} for sid in sorted(coverage)},
        "sources": [
            {"source_release_id": s["source_release_id"], "edition": s.get("edition")}
            for s in manifest["sources"]
        ],
        "conflicts": _conflicts(new_dir),
    }
    if previous is None:
        return out

    old_dir = previous if previous.is_dir() else None
    old = _load(previous / "manifest.json" if previous.is_dir() else previous)
    old_coverage = {c["series_id"]: c for c in old["coverage"]}
    old_domains = _series_domains(old_dir, old)
    old_by_domain: dict[str, int] = defaultdict(int)
    for sid, c in old_coverage.items():
        old_by_domain[old_domains[sid]] += c["observations"]
    common = sorted(coverage.keys() & old_coverage.keys())
    changed = {}
    for sid in common:
        fields = {
            k: [old_coverage[sid][k], coverage[sid][k]]
            for k in COVERAGE_FIELDS
            if old_coverage[sid][k] != coverage[sid][k]
        }
        if fields:
            changed[sid] = fields
    old_sources = {s["source_release_id"] for s in old["sources"]}
    new_sources = {s["source_release_id"] for s in manifest["sources"]}
    has_shards = old_dir is not None and all((old_dir / s["path"]).is_file() for s in old["shards"])

    out.update(
        compared=True,
        reason=None,
        previous={"release_id": old["release_id"], "label": previous_label or "given manifest"},
        added_series=sorted(coverage.keys() - old_coverage.keys()),
        removed_series=sorted(old_coverage.keys() - coverage.keys()),
        domain_rows_before={d: old_by_domain[d] for d in sorted(old_by_domain)},
        changed_coverage=changed,
        sources_added=sorted(new_sources - old_sources),
        sources_removed=sorted(old_sources - new_sources),
        revisions=_revisions((new_dir, manifest), (old_dir, old), common)
        if has_shards
        else {"compared": False, "reason": "The previous release's shard files were not available."},
    )
    return out


def _say(value: Any) -> str:
    """A value the source does not state is written so, never as zero."""
    if value is None:
        return "not stated"
    return f"{value:,}" if isinstance(value, int) else str(value)


def _capped(lines: list[str], total: int) -> list[str]:
    return lines + ([f"- and {total - LIST_CAP} more (see the JSON)"] if total > LIST_CAP else [])


def _changes(d: Mapping[str, Any]) -> list[str]:
    r = d["revisions"]
    lines = [
        "",
        "## Changes",
        "",
        f"- Added series: {len(d['added_series'])}",
        f"- Removed series: {len(d['removed_series'])}",
        f"- Series with changed rows or coverage: {len(d['changed_coverage'])}",
    ]
    if r["compared"]:
        lines.append(
            f"- Revisions in {r['series_compared']} shared series: {_say(r['values_changed'])} values "
            f"changed, {_say(r['annotations_changed'])} annotations only, {_say(r['keys_added'])} keys "
            f"added, {_say(r['keys_removed'])} keys removed"
        )
    else:
        lines.append(f"- Revisions: not compared. {r['reason']}")
    for title, key in (("Added", "added_series"), ("Removed", "removed_series")):
        if d[key]:
            lines += ["", f"### {title}", ""]
            lines += _capped([f"- `{s}`" for s in d[key][:LIST_CAP]], len(d[key]))
    if d["changed_coverage"]:
        rows = [
            f"- `{sid}`: " + "; ".join(f"{k} {_say(a)} → {_say(b)}" for k, (a, b) in fields.items())
            for sid, fields in list(d["changed_coverage"].items())[:LIST_CAP]
        ]
        lines += ["", "### Changed rows or coverage (before → after)", ""]
        lines += _capped(rows, len(d["changed_coverage"]))
    if r["compared"] and r["samples"]:
        lines += [
            "",
            f"### Revised values (first {len(r['samples'])}, capped at {r['sample_cap']})",
            "",
            "| Series | Area | Period | Before | After |",
            "|---|---|---|---|---|",
        ]
        lines += [
            f"| `{s['series_id']}` | {s['geo_id']} | {s['period_id']} | "
            f"{_say(s['before']['raw_value'])} ({s['before']['status']}) | "
            f"{_say(s['after']['raw_value'])} ({s['after']['status']}) |"
            for s in r["samples"]
        ]
    return lines


def markdown(d: Mapping[str, Any]) -> str:
    """The release body."""
    lines = [
        f"# Data release candidate {d['release_id']}",
        "",
        "Independent project; not an FAO or UN product. A draft for the owner to review.",
        "",
    ]
    if d["compared"]:
        lines.append(f"Compared with `{d['previous']['release_id']}` ({d['previous']['label']}).")
    else:
        lines.append(f"**Nothing to compare with.** {d['reason']}")
    if p := d["package"]:
        lines += ["", f"Package `{p['name']}`: {_say(p['bytes'])} bytes, SHA-256 `{p['sha256']}`."]
    lines += ["", f"{_say(d['totals']['series'])} series, {_say(d['totals']['rows'])} observations."]
    if d["compared"]:
        lines += _changes(d)

    before = d.get("domain_rows_before")
    head, rule = "| Domain | Series | Observations |", "|---|---:|---:|"
    if before is not None:
        head, rule = head + " Before |", rule + "---:|"
    lines += ["", "## Observations by domain", "", head, rule]
    for name, c in d["domains"].items():
        row = f"| {name} | {_say(c['series'])} | {_say(c['rows'])} |"
        if before is not None:
            row += f" {_say(before[name]) if name in before else 'not in it'} |"
        lines.append(row)

    lines += ["", "## Source vintages", "", "| Source release | Edition |", "|---|---|"]
    lines += [f"| `{s['source_release_id']}` | {_say(s['edition'])} |" for s in d["sources"]]
    if d["compared"] and (d["sources_added"] or d["sources_removed"]):
        added = ", ".join(f"`{s}`" for s in d["sources_added"]) or "none"
        removed = ", ".join(f"`{s}`" for s in d["sources_removed"]) or "none"
        lines += ["", f"New since the previous release: {added}. No longer used: {removed}."]

    c = d["conflicts"]
    warnings = ", ".join(f"{k} {v:,}" for k, v in sorted(c["qa_warnings"].items())) or "none"
    lines += [
        "",
        "## Conflicts, QA, and reconciliation",
        "",
        f"- QA errors: {_say(c['qa_errors'])}",
        f"- QA warnings: {warnings}",
        f"- Reconciliation: {_say(c['reconciliation_mismatches'])} mismatches in "
        f"{_say(c['reconciliation_sampled'])} sampled source rows (a sample, not a guarantee)",
        f"- Derived check: {_say(c['derived_mismatches'])} mismatches in {_say(c['derived_checked'])} values",
        "",
        "<details><summary>Observations and coverage by series</summary>",
        "",
        "| Series | Observations | Areas | Periods | First | Last |",
        "|---|---:|---:|---:|---|---|",
    ]
    lines += [
        f"| `{sid}` | " + " | ".join(_say(c[k]) for k in COVERAGE_FIELDS) + " |"
        for sid, c in d["series"].items()
    ]
    lines += ["", "</details>", ""]
    return "\n".join(lines)


def write(d: Mapping[str, Any], out_dir: Path) -> tuple[Path, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    md, js = out_dir / "changelog.md", out_dir / "changelog.json"
    md.write_text(markdown(d), encoding="utf-8", newline="\n")
    js.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return md, js
