"""FAOSTAT domain inventory and proposed R-FAO-05 coverage roadmap (M5-06; R-FAO-01, R-FAO-05).

Builds ``catalogue/domains.json`` from the pinned ``datasets_E.json`` bulk catalogue and
``config/catalogue.yaml``. Availability rules and proposed roadmap priorities live exclusively in
config (never hardcoded here, never computed from invented scores).
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml

from agrinexus import contracts, faostat, registry

CATALOGUE_CONFIG_PATH = registry.REPO_ROOT / "config" / "catalogue.yaml"
OFFICIAL_DOMAIN_URL = "https://www.fao.org/faostat/en/#data/{code}"
ROADMAP_CRITERIA = ("demand", "coverage", "quality", "relevance", "licence", "size")


class CatalogueConfigError(ValueError):
    """Raised when config/catalogue.yaml is missing required structure."""


@dataclass(frozen=True)
class CatalogueSnapshot:
    """Pinned snapshot of FAOSTAT's ``datasets_E.json`` passed into the release builder."""

    catalogue_date: str
    catalogue_url: str
    catalogue_sha256: str
    entries: Mapping[str, faostat.CatalogueEntry]


def snapshot_from_file(
    path: Path,
    *,
    catalogue_date: str,
    catalogue_url: str,
    allowed_hosts: tuple[str, ...],
) -> CatalogueSnapshot:
    """Load a pinned catalogue JSON file (such as ``fixtures/faostat/catalogue.json``)."""
    body = path.read_bytes()
    payload = json.loads(body.decode("utf-8"))
    entries = faostat.parse_catalogue(payload, allowed_hosts)
    return CatalogueSnapshot(
        catalogue_date=catalogue_date,
        catalogue_url=catalogue_url,
        catalogue_sha256=hashlib.sha256(body).hexdigest(),
        entries=entries,
    )


def snapshot_from_cached(cached: faostat.CachedCatalogue) -> CatalogueSnapshot:
    return CatalogueSnapshot(
        catalogue_date=cached.catalogue_date,
        catalogue_url=cached.catalogue_url,
        catalogue_sha256=cached.sha256,
        entries=cached.entries,
    )


def load_config(path: Path = CATALOGUE_CONFIG_PATH) -> dict[str, Any]:
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise CatalogueConfigError(f"{path}: expected a mapping")
    for key in ("roadmap_status", "non_faostat_note", "restricted_or_pending", "roadmap_defaults"):
        if key not in raw:
            raise CatalogueConfigError(f"{path}: missing required key {key!r}")
    return raw


def domain_group(name: str) -> str:
    """FAOSTAT group prefix from ``DatasetName`` (before the first ``:``)."""
    clean = name.removesuffix(" (synthetic fixture)").strip()
    if ":" in clean:
        prefix = clean.split(":", 1)[0].strip()
        if prefix:
            return prefix
    return clean or "FAOSTAT"


def _iso_date(stamp: str | None, fallback: str) -> str:
    if stamp and len(stamp) >= 10:
        head = stamp[:10]
        if head[4:5] == "-" and head[7:8] == "-":
            return head
    return fallback


def _merge_reasons(
    defaults: Mapping[str, Any],
    override: Mapping[str, Any] | None,
) -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    override_map = override or {}
    for crit in ROADMAP_CRITERIA:
        val = override_map.get(crit) or defaults.get(crit)
        if not isinstance(val, Mapping) or not val.get("en") or not val.get("fr"):
            raise CatalogueConfigError(f"roadmap reason {crit!r} must provide both en and fr text")
        out[crit] = {"en": str(val["en"]).strip(), "fr": str(val["fr"]).strip()}
    return out


def build_domain_inventory(
    *,
    release_id: str,
    synthetic: bool,
    snapshot: CatalogueSnapshot,
    series_records: Sequence[Mapping[str, Any]],
    source_records: Sequence[Mapping[str, Any]],
    config_path: Path = CATALOGUE_CONFIG_PATH,
) -> dict[str, Any]:
    """Build and validate ``catalogue/domains.json`` (contracts 1.16.0)."""
    cfg = load_config(config_path)
    restricted_cfg: Mapping[str, Any] = cfg.get("restricted_or_pending") or {}
    caveats_cfg: Mapping[str, Any] = cfg.get("caveats") or {}
    roadmap_defaults: Mapping[str, Any] = cfg.get("roadmap_defaults") or {}
    default_reasons: Mapping[str, Any] = roadmap_defaults.get("reasons") or {}
    default_priority = str(roadmap_defaults.get("priority") or "low")
    roadmap_domains: Mapping[str, Any] = cfg.get("roadmap_domains") or {}

    # Aggregate published release series by FAOSTAT domain code.
    series_by_domain: dict[str, list[Mapping[str, Any]]] = {}
    for s in series_records:
        if s.get("source_id") != "faostat" and s.get("provenance_class") != "derived":
            continue
        dom = s.get("domain")
        if dom:
            series_by_domain.setdefault(str(dom).upper(), []).append(s)

    source_ids_present = {str(src.get("source_id") or "") for src in source_records}

    domains: list[dict[str, Any]] = []
    counts = {
        "total_live": 0,
        "in_agrinexus": 0,
        "at_source_not_integrated": 0,
        "restricted_or_pending": 0,
    }

    for code in sorted(snapshot.entries):
        entry = snapshot.entries[code]
        code_upper = code.upper()
        published = series_by_domain.get(code_upper, [])
        themes = sorted(
            {
                str(t["id"])
                for s in published
                for t in (s.get("themes") or [])
                if isinstance(t, Mapping) and t.get("id")
            }
        )
        licence_ids = sorted({str(s["licence_id"]) for s in published if s.get("licence_id")})
        experimental = any(s.get("status") == "experimental" for s in published)

        reason: dict[str, str] | None = None
        owner_actions: list[int] = []
        decisions: list[str] = []

        if code_upper in restricted_cfg:
            # Restricted/pending domains stay restricted_or_pending even in local releases carrying them.
            availability = "restricted_or_pending"
            rcfg = restricted_cfg[code_upper]
            reason = {"en": str(rcfg["reason"]["en"]).strip(), "fr": str(rcfg["reason"]["fr"]).strip()}
            owner_actions = sorted({int(x) for x in rcfg.get("owner_actions") or []})
            decisions = sorted({str(x) for x in rcfg.get("decisions") or []})
            if not licence_ids and rcfg.get("licence_ids"):
                licence_ids = sorted({str(x) for x in rcfg["licence_ids"]})
        elif published:
            availability = "in_agrinexus"
            if code_upper in caveats_cfg:
                ccfg = caveats_cfg[code_upper]
                reason = {"en": str(ccfg["reason"]["en"]).strip(), "fr": str(ccfg["reason"]["fr"]).strip()}
                owner_actions = sorted({int(x) for x in ccfg.get("owner_actions") or []})
                decisions = sorted({str(x) for x in ccfg.get("decisions") or []})
                if ccfg.get("experimental"):
                    experimental = True
        else:
            availability = "at_source_not_integrated"

        rm_override = roadmap_domains.get(code_upper) or {}
        if availability == "in_agrinexus":
            priority = "integrated"
        else:
            priority = str(rm_override.get("priority") or default_priority)
            if priority == "integrated":
                # A domain not present in this release cannot claim priority "integrated".
                priority = "high"

        domains.append(
            {
                "code": code_upper,
                "name": entry.name,
                "group": domain_group(entry.name),
                "topic": entry.topic,
                "fao_date": _iso_date(entry.date_update, snapshot.catalogue_date),
                "official_url": OFFICIAL_DOMAIN_URL.format(code=code_upper),
                "bulk_url": entry.url,
                "file_size": str(entry.file_size or ""),
                "file_rows": entry.file_rows,
                "availability": availability,
                "reason": reason,
                "owner_actions": owner_actions,
                "decisions": decisions,
                "series_count": len(published),
                "themes": themes,
                "licence_ids": licence_ids,
                "experimental": experimental,
                "roadmap": {
                    "priority": priority,
                    "proposed": True,
                    "reasons": _merge_reasons(default_reasons, rm_override.get("reasons")),
                },
            }
        )
        counts["total_live"] += 1
        counts[availability] += 1

    supplementary_sources: list[dict[str, Any]] = []
    for raw_sup in cfg.get("supplementary_sources") or []:
        sid = str(raw_sup["source_id"])
        cfg_avail = str(raw_sup["availability"])
        reason_cfg = raw_sup["reason"]
        if cfg_avail == "restricted_or_pending":
            sup_avail = "restricted_or_pending"
        elif sid in source_ids_present:
            sup_avail = "in_agrinexus"
        elif raw_sup.get("if_absent"):
            # A source this release leaves out (D-142): its own availability and reason apply.
            absent = raw_sup["if_absent"]
            sup_avail = str(absent["availability"])
            reason_cfg = absent["reason"]
        else:
            sup_avail = "at_source_not_integrated"
        supplementary_sources.append(
            {
                "source_id": sid,
                "name": {"en": str(raw_sup["name"]["en"]).strip(), "fr": str(raw_sup["name"]["fr"]).strip()},
                "availability": sup_avail,
                "licence_id": str(raw_sup["licence_id"]),
                "official_url": str(raw_sup["official_url"]),
                "reason": {
                    "en": str(reason_cfg["en"]).strip(),
                    "fr": str(reason_cfg["fr"]).strip(),
                },
                "owner_actions": sorted({int(x) for x in raw_sup.get("owner_actions") or []}),
                "decisions": sorted({str(x) for x in raw_sup.get("decisions") or []}),
            }
        )

    inventory: dict[str, Any] = {
        "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
        "release_id": release_id,
        "synthetic": synthetic,
        "catalogue_date": snapshot.catalogue_date,
        "catalogue_url": snapshot.catalogue_url,
        "catalogue_sha256": snapshot.catalogue_sha256,
        "roadmap_status": "proposed",
        "non_faostat_note": {
            "en": str(cfg["non_faostat_note"]["en"]).strip(),
            "fr": str(cfg["non_faostat_note"]["fr"]).strip(),
        },
        "counts": counts,
        "domains": domains,
        "supplementary_sources": supplementary_sources,
    }
    contracts.validate("domain-inventory", inventory)
    return inventory
