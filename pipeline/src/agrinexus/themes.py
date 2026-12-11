"""Theme register ``config/themes.yaml`` (M2-07, R-UX-02): the groups of the indicator picker.

A series belongs to the theme of each of its register aliases. A theme lists alias prefixes, matched on
whole dot-separated segments (``agriculture.land`` covers ``agriculture.land.cropland`` but not
``agriculture.land_share.forest_land``); every alias must fall in exactly one theme. Releases carry each
series' themes with their EN/FR labels and register position, so the app needs no list of its own.
"""

from __future__ import annotations

import json
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml
from jsonschema import Draft202012Validator

from agrinexus import registry

THEMES_PATH = registry.CONFIG_DIR / "themes.yaml"
SCHEMA_PATH = registry.CONFIG_DIR / "themes.schema.json"


class ThemeError(ValueError):
    """The theme register breaks its schema or its rules, or a series has no theme."""


@dataclass(frozen=True)
class Theme:
    theme_id: str
    label: dict[str, str]
    prefixes: tuple[str, ...]
    order: int

    def record(self) -> dict[str, Any]:
        return {"id": self.theme_id, "label": dict(self.label), "order": self.order}


@dataclass(frozen=True)
class Themes:
    themes: tuple[Theme, ...]

    @property
    def by_id(self) -> dict[str, Theme]:
        return {t.theme_id: t for t in self.themes}

    def matching(self, alias: str) -> list[Theme]:
        segs = alias.split(".")
        return [t for t in self.themes if any(segs[: len(p.split("."))] == p.split(".") for p in t.prefixes)]

    def for_aliases(self, aliases: Iterable[str]) -> list[str]:
        """Theme ids of a series' aliases, in register order. Raises when an alias has none or two."""
        found: set[str] = set()
        for alias in aliases:
            hits = self.matching(alias)
            if len(hits) != 1:
                what = "no theme" if not hits else f"{len(hits)} themes {[t.theme_id for t in hits]}"
                raise ThemeError(f"alias {alias} falls in {what} (config/themes.yaml)")
            found.add(hits[0].theme_id)
        return [t.theme_id for t in self.themes if t.theme_id in found]

    def records(self, ids: Sequence[str]) -> list[dict[str, Any]]:
        """Release records ``{id, label}`` for theme ids, in register order; unknown ids raise."""
        unknown = sorted(set(ids) - set(self.by_id))
        if unknown:
            raise ThemeError(f"unknown theme ids {unknown} (config/themes.yaml)")
        return [t.record() for t in self.themes if t.theme_id in set(ids)]


def load(path: Path | None = None) -> Themes:
    raw = yaml.safe_load((path or THEMES_PATH).read_text(encoding="utf-8"))
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    problems = [
        f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}"
        for e in Draft202012Validator(schema).iter_errors(raw)
    ]
    if problems:
        raise ThemeError("config/themes.yaml breaks its schema:\n" + "\n".join(problems))
    themes = tuple(
        Theme(str(t["id"]), dict(t["label"]), tuple(str(p) for p in t["prefixes"]), i)
        for i, t in enumerate(raw["themes"])
    )
    seen: set[str] = set()
    for t in themes:
        if t.theme_id in seen:
            problems.append(f"theme {t.theme_id} is listed twice")
        seen.add(t.theme_id)
        if any(p.split(".")[0] != t.theme_id.split(".")[0] for p in t.prefixes):
            problems.append(f"theme {t.theme_id}: every prefix must start with its module")
    if problems:
        raise ThemeError("config/themes.yaml breaks the theme rules:\n" + "\n".join(problems))
    return Themes(themes)
