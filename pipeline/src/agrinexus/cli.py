"""Command-line entry point: ``agrinexus``.

Subcommands are registered only once they work: ``sources`` and ``fetch`` (M1-06), ``release
--fixtures`` (M1-07), and, from M1-09, ``fetch faostat --labels fr``, ``fetch boundaries``, and
``release --config`` for real releases, from M2-01 ``series`` (the series register), from M3-03
``trade-scope`` (the partner crosswalk and the trade scope's row counts), and from M6-06 ``release-diff``
(the change log against an earlier release).
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
from collections.abc import Sequence
from pathlib import Path

from agrinexus import __version__

EXIT_OK = 0
EXIT_QUARANTINED = 2
EXIT_SOURCE_PROBLEM = 3
EXIT_REJECTED = 4  # validation errors: nothing was written


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="agrinexus",
        description="AgriNexus data pipeline (independent project; not an FAO product).",
    )
    parser.add_argument("--version", action="version", version=f"agrinexus {__version__}")
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("sources", help="list the source register (config/sources.yaml)")

    ser = sub.add_parser(
        "series", help="check the series register (config/series/); with --verify, against fetched archives"
    )
    ser.add_argument("--verify", action="store_true", help="re-read fetched archives: codes, units, periods")
    ser.add_argument("--domain", action="append", help="verify only this domain (repeatable)")
    ser.add_argument("--out", type=Path, help="write the verification report (JSON) to this file")
    ser.add_argument("--data-dir", type=Path, help="data directory (default: AGRINEXUS_DATA_DIR or ./data)")

    trade = sub.add_parser(
        "trade-scope",
        help="type TM's partners and count the TCL and TM rows in the trade scope (config/trade.yaml)",
    )
    trade.add_argument("--out", type=Path, help="write the report (JSON) to this file")
    trade.add_argument("--data-dir", type=Path, help="data directory (default: AGRINEXUS_DATA_DIR or ./data)")

    fetch = sub.add_parser(
        "fetch",
        help="fetch or register FAOSTAT bulk archives and their French labels, UNICEF JME, or boundaries",
    )
    fetch.add_argument("source", choices=["faostat", "unicef_jme", "boundaries"])
    fetch.add_argument("--domain", action="append", help="domain code, e.g. QCL (repeatable; faostat only)")
    fetch.add_argument(
        "--catalogue",
        action="store_true",
        help="fetch and cache FAOSTAT's live datasets_E.json domain catalogue (faostat only)",
    )
    fetch.add_argument(
        "--input",
        type=Path,
        help="offline mode: directory holding the official files (FAOSTAT ZIPs; JME CSV and structure.json)",
    )
    fetch.add_argument(
        "--labels",
        choices=["fr"],
        help="read only the code lists of the archive in this language (by range requests)",
    )
    fetch.add_argument(
        "--api",
        action="store_true",
        help="faostat only: use the FAOSTAT API with the developer credentials in FAOSTAT_USERNAME and "
        "FAOSTAT_PASSWORD (with --ping, --catalogue, or --domain)",
    )
    fetch.add_argument("--ping", action="store_true", help="with --api: GET ping (no credentials needed)")
    fetch.add_argument(
        "--probe",
        type=Path,
        metavar="CONFIG",
        help="with --api: sign in, log the sign-in response's key names, and save each domain's code lists "
        "(EN and FR) for the domains of this release config (ADR 0007)",
    )
    fetch.add_argument(
        "--series", action="append", help="with --api --domain: only this series id (repeatable)"
    )
    fetch.add_argument("--data-dir", type=Path, help="data directory (default: AGRINEXUS_DATA_DIR or ./data)")

    release = sub.add_parser("release", help="build a release directory (manifest, catalogue, shards)")
    mode = release.add_mutually_exclusive_group(required=True)
    mode.add_argument(
        "--fixtures", action="store_true", help="build the synthetic fixture release from fixtures/"
    )
    mode.add_argument(
        "--config",
        type=Path,
        help="build a real release from fetched archives, e.g. config/releases/<id>.yaml",
    )
    release.add_argument("--out", type=Path, help="releases directory (default: ./releases)")
    release.add_argument(
        "--data-dir", type=Path, help="data directory (default: AGRINEXUS_DATA_DIR or ./data)"
    )

    delta = sub.add_parser(
        "release-diff", help="write a release's change log against an earlier one (Markdown and JSON)"
    )
    delta.add_argument("release", type=Path, help="the new release directory")
    delta.add_argument(
        "--previous",
        type=Path,
        help="the last approved release: its directory, or its manifest.json alone (no revisions then)",
    )
    delta.add_argument("--previous-label", help="what the previous release is, for the change log")
    delta.add_argument("--out", type=Path, required=True, help="folder for changelog.md and changelog.json")
    return parser


def _release_diff(args: argparse.Namespace) -> int:
    from agrinexus import release_diff

    try:
        found = release_diff.diff(args.release, args.previous, previous_label=args.previous_label)
    except (OSError, KeyError, ValueError) as exc:
        print(json.dumps({"status": "error", "reason": str(exc)}))
        return EXIT_SOURCE_PROBLEM
    md, js = release_diff.write(found, args.out)
    print(json.dumps({"status": "ok", "compared": found["compared"], "markdown": str(md), "json": str(js)}))
    return EXIT_OK


def _git_commit() -> str | None:
    import shutil
    import subprocess

    from agrinexus.registry import REPO_ROOT

    git = shutil.which("git")
    if git is None:
        return None
    done = subprocess.run(  # noqa: S603 - fixed arguments, no user input
        [git, "-C", str(REPO_ROOT), "rev-parse", "HEAD"], capture_output=True, text=True, check=False
    )
    commit = done.stdout.strip()
    return commit if done.returncode == 0 and len(commit) == 40 else None


def _release(args: argparse.Namespace) -> int:
    from agrinexus import faostat, geography, inputs, labels, licences
    from agrinexus.net import DownloadError
    from agrinexus.registry import REPO_ROOT
    from agrinexus.release import ReleaseError

    out = args.out or REPO_ROOT / "releases"
    out.mkdir(parents=True, exist_ok=True)
    try:
        if args.config:
            data_dir = args.data_dir or faostat.default_data_dir()
            result = inputs.build_real_release(args.config, out, data_dir, repository_commit=_git_commit())
        else:
            result = inputs.build_fixture_release(out, repository_commit=_git_commit())
    except (
        ReleaseError,
        inputs.InputError,
        labels.LabelError,
        geography.GeographyError,
        licences.LicenceError,
        DownloadError,
        FileNotFoundError,
    ) as exc:
        print(json.dumps({"status": "error", "reason": str(exc)}))
        return EXIT_SOURCE_PROBLEM
    print(inputs.summary(result))
    return EXIT_OK if result.ok else EXIT_REJECTED


def _sources() -> int:
    from agrinexus import registry

    raw = registry.load_raw()
    for sid, src in raw["sources"].items():
        adapter = src["adapter"] or "planned"
        print(f"{sid}: {src['publisher']} [{adapter}]")
        for code, d in (src.get("domains") or {}).items():
            state = f"layout inspected {d['inspected']}" if "columns" in d else "layout not yet reviewed"
            print(f"  {code:5} {d['licence']}  {d['title']} ({state})")
    return EXIT_OK


def _series(args: argparse.Namespace) -> int:
    """Check the series register; with ``--verify``, compare it with the fetched archives (M2-01)."""
    from agrinexus import faostat, series

    try:
        register = series.load()
    except series.SeriesRegisterError as exc:
        print(json.dumps({"status": "error", "reason": str(exc)}, ensure_ascii=False))
        return EXIT_REJECTED
    out: dict[str, object] = {"status": "ok", "counts": register.counts()}
    if args.verify:
        data_dir = args.data_dir or faostat.default_data_dir()
        try:
            report = series.verify(register, data_dir, args.domain)
        except series.SeriesRegisterError as exc:
            print(json.dumps({"status": "error", "reason": str(exc)}, ensure_ascii=False))
            return EXIT_SOURCE_PROBLEM
        if args.out:
            args.out.parent.mkdir(parents=True, exist_ok=True)
            args.out.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        out["verified_series"] = len(report["series"])
        out["problems"] = report["problems"]
        if report["problems"]:
            out["status"] = "mismatch"
    print(json.dumps(out, ensure_ascii=False))
    return EXIT_OK if out["status"] == "ok" else EXIT_REJECTED


def _trade_scope(args: argparse.Namespace) -> int:
    """Type TM's partners and measure the trade scope's rows (M3-03, R-DATA-07)."""
    from agrinexus import faostat, partners

    try:
        cfg = partners.load()
    except partners.TradeConfigError as exc:
        print(json.dumps({"status": "error", "reason": str(exc)}, ensure_ascii=False))
        return EXIT_REJECTED
    try:
        report = partners.report(args.data_dir or faostat.default_data_dir(), cfg)
    except FileNotFoundError as exc:
        print(json.dumps({"status": "error", "reason": str(exc)}, ensure_ascii=False))
        return EXIT_SOURCE_PROBLEM
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    summary = {
        "status": "ok" if not report["problems"] else "mismatch",
        "partner_codes_by_type": report["partners"]["codes_by_type"],
        "matrix_scope_rows": report["matrix"]["scope_rows"],
        "totals_scope_rows": report["totals"]["scope_rows"],
        "self_pairs": {k: v for k, v in report["matrix"]["self_pairs"].items() if k != "scope_reporters"},
        "problems": report["problems"],
    }
    print(json.dumps(summary, ensure_ascii=False))
    return EXIT_OK if not report["problems"] else EXIT_REJECTED


def _fetch_boundaries(data_dir: Path) -> int:
    from agrinexus import boundaries, geography
    from agrinexus.net import DownloadError, Http

    cfg = geography.load_config()
    try:
        with Http(boundaries.allowed_hosts(), min_interval=1.0) as http:
            receipt, _ = boundaries.fetch(cfg, data_dir, http)
    except DownloadError as exc:
        print(json.dumps({"source": "boundaries", "status": "error", "reason": str(exc)}))
        return EXIT_SOURCE_PROBLEM
    files = {k: v["sha256"] for k, v in receipt.files.items()}
    print(json.dumps({"source": "boundaries", "geometry_id": receipt.geometry_id, "sha256": files}))
    return EXIT_OK


def _fetch_unicef(args: argparse.Namespace, data_dir: Path) -> int:
    from agrinexus import registry, unicef
    from agrinexus.net import DownloadError, Http

    source = registry.sdmx(source_id="unicef_jme")
    try:
        if args.input:
            status, receipt = "registered", unicef.import_local(source, args.input, data_dir)
        else:
            with Http(source.allowed_hosts, min_interval=source.request_interval_seconds) as http:
                status, receipt = unicef.fetch(source, data_dir, http)
    except unicef.Quarantined as exc:
        print(json.dumps({"source": source.source_id, "status": "quarantined", "reason": str(exc)}))
        return EXIT_REJECTED
    except (DownloadError, unicef.SdmxError, FileNotFoundError) as exc:
        print(json.dumps({"source": source.source_id, "status": "error", "reason": str(exc)}))
        return EXIT_SOURCE_PROBLEM
    print(
        json.dumps(
            {
                "source": source.source_id,
                "dataflow": receipt.dataflow,
                "status": status,
                "version": receipt.version,
                "rows": receipt.rows,
                "sha256": receipt.sha256,
            }
        )
    )
    return EXIT_OK


def _fetch_labels(args: argparse.Namespace, data_dir: Path) -> int:
    from agrinexus import faostat, labels, registry
    from agrinexus.archive import UnsafeArchiveError
    from agrinexus.net import DownloadError, Http

    source = registry.faostat()
    worst = EXIT_OK
    with Http(source.allowed_hosts, min_interval=source.request_interval_seconds) as http:
        for code in args.domain:
            try:
                receipt, _ = labels.fetch_french(source, source.domain(code), data_dir, http)
                print(
                    json.dumps(
                        {
                            "domain": code,
                            "labels": "fr",
                            "version": receipt.version,
                            "bytes_fetched": receipt.bytes_fetched,
                        }
                    )
                )
            except (
                faostat.SourceChanged,
                DownloadError,
                UnsafeArchiveError,
                labels.LabelError,
                registry.RegistryError,
            ) as exc:
                print(json.dumps({"domain": code, "labels": "fr", "status": "error", "reason": str(exc)}))
                worst = EXIT_SOURCE_PROBLEM
    return worst


def _fetch(args: argparse.Namespace) -> int:
    from agrinexus import faostat, registry
    from agrinexus.net import DownloadError, Http

    data_dir = args.data_dir or faostat.default_data_dir()
    if args.source == "boundaries":
        return _fetch_boundaries(data_dir)
    if args.source == "unicef_jme":
        return _fetch_unicef(args, data_dir)
    if args.api:
        from agrinexus import faostat_api

        if not (args.ping or args.catalogue or args.domain or args.probe):
            print(
                json.dumps(
                    {"status": "error", "reason": "--api needs --ping, --catalogue, --probe, or --domain"}
                )
            )
            return EXIT_SOURCE_PROBLEM
        probe_domains = None
        if args.probe:
            import yaml

            cfg = yaml.safe_load(args.probe.read_text(encoding="utf-8"))
            probe_domains = [str(d) for d in cfg.get("domains", [])]
        return faostat_api.run_cli(
            probe_domains=probe_domains,
            ping=args.ping,
            catalogue=args.catalogue,
            domains=args.domain,
            series_ids=args.series,
            data_dir=data_dir,
        )
    if args.catalogue:
        source = registry.faostat()
        try:
            with Http(source.allowed_hosts, min_interval=source.request_interval_seconds) as http:
                cached = faostat.fetch_and_cache_catalogue(http, source, data_dir)
        except (faostat.SourceChanged, DownloadError) as exc:
            print(json.dumps({"source": "faostat", "catalogue": True, "status": "error", "reason": str(exc)}))
            return EXIT_SOURCE_PROBLEM
        print(
            json.dumps(
                {
                    "source": "faostat",
                    "catalogue": True,
                    "status": "cached",
                    "catalogue_date": cached.catalogue_date,
                    "datasets": len(cached.entries),
                    "sha256": cached.sha256,
                }
            )
        )
        if not args.domain:
            return EXIT_OK
    if not args.domain:
        print(
            json.dumps(
                {"status": "error", "reason": "--domain is required for faostat (or pass --catalogue)"}
            )
        )
        return EXIT_SOURCE_PROBLEM
    if args.labels:
        return _fetch_labels(args, data_dir)
    source = registry.faostat()
    worst = EXIT_OK
    http: Http | None = None
    catalogue = None
    try:
        for code in args.domain:
            try:
                if args.input:
                    result = faostat.import_local(source, code, args.input, data_dir)
                else:
                    if http is None:
                        http = Http(source.allowed_hosts, min_interval=source.request_interval_seconds)
                        catalogue = faostat.fetch_and_cache_catalogue(http, source, data_dir).entries
                    result = faostat.fetch_bulk(source, code, data_dir, http, catalogue=catalogue)
                print(
                    json.dumps(
                        {
                            "domain": code,
                            "status": result.status,
                            "version": result.receipt.version,
                            "sha256": result.receipt.sha256,
                        }
                    )
                )
            except faostat.Quarantined as exc:
                print(
                    json.dumps(
                        {"domain": code, "status": "quarantined", "reason": str(exc), "path": str(exc.path)}
                    )
                )
                worst = max(worst, EXIT_QUARANTINED)
            except (faostat.SourceChanged, DownloadError, FileNotFoundError, registry.RegistryError) as exc:
                print(json.dumps({"domain": code, "status": "error", "reason": str(exc)}))
                worst = max(worst, EXIT_SOURCE_PROBLEM)
    except (faostat.SourceChanged, DownloadError) as exc:  # the catalogue itself failed
        print(json.dumps({"status": "error", "reason": str(exc)}))
        worst = EXIT_SOURCE_PROBLEM
    finally:
        if http is not None:
            http.close()
    return worst


def main(argv: Sequence[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s", stream=sys.stderr)
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command == "sources":
        return _sources()
    if args.command == "series":
        return _series(args)
    if args.command == "fetch":
        return _fetch(args)
    if args.command == "trade-scope":
        return _trade_scope(args)
    if args.command == "release":
        return _release(args)
    if args.command == "release-diff":
        return _release_diff(args)
    parser.print_help()
    return EXIT_OK


if __name__ == "__main__":
    raise SystemExit(main())
