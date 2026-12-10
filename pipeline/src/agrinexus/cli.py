"""Command-line entry point: ``agrinexus``.

Only ``--version`` exists in M1-01. Subcommands arrive with their tasks (M1-06 fetch, M1-07 release);
none are registered before they work.
"""

from __future__ import annotations

import argparse
from collections.abc import Sequence

from agrinexus import __version__


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="agrinexus",
        description="AgriNexus data pipeline (independent project; not an FAO product).",
    )
    parser.add_argument("--version", action="version", version=f"agrinexus {__version__}")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    parser.parse_args(argv)
    parser.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
