"""Command-line entry point: ``agrinexus``.

Subcommands are registered only once they work: ``sources`` (M1-06) and ``fetch`` (M1-06).
``release`` arrives in M1-07.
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


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="agrinexus",
        description="AgriNexus data pipeline (independent project; not an FAO product).",
    )
    parser.add_argument("--version", action="version", version=f"agrinexus {__version__}")
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("sources", help="list the source register (config/sources.yaml)")

    fetch = sub.add_parser("fetch", help="fetch or register official FAOSTAT bulk archives")
    fetch.add_argument("source", choices=["faostat"])
    fetch.add_argument("--domain", action="append", required=True, help="domain code, e.g. QCL (repeatable)")
    fetch.add_argument("--input", type=Path, help="offline mode: directory holding the official ZIP files")
    fetch.add_argument("--data-dir", type=Path, help="data directory (default: AGRINEXUS_DATA_DIR or ./data)")
    return parser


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


def _fetch(args: argparse.Namespace) -> int:
    from agrinexus import faostat, registry
    from agrinexus.net import DownloadError, Http

    source = registry.faostat()
    data_dir = args.data_dir or faostat.default_data_dir()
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
                        catalogue = faostat.fetch_catalogue(http, source)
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
    if args.command == "fetch":
        return _fetch(args)
    parser.print_help()
    return EXIT_OK


if __name__ == "__main__":
    raise SystemExit(main())
