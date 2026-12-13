"""FAOSTAT code lists and bilingual labels (R-I18N, R-DATA-02, R-DATA-05).

English labels come from the code lists inside the English bulk archive (already fetched and checked).
French labels come from the code lists inside the French bulk archive, read by HTTP range requests
(:mod:`agrinexus.remote_zip`), and are saved with a receipt under
``data/raw/faostat/<domain>/labels-fr/<version>/``.

The code lists write ``; `` where the data file and the FAOSTAT website write ``, `` (``China; mainland``
for ``China, mainland``), so that labels need no CSV quoting. This was checked on the QCL archive of
2025-12-31: all 244 area and 301 item labels of the data file equal their code-list label with ``; ``
read as ``, ``. :func:`display_label` applies that reading to both languages;
:func:`check_against_data` re-checks the English side on every build. Some code lists (TCL) also write a
real ``,`` as ``;`` and ``'`` as ``"``; where the data file differs from the code list only in that way,
:func:`adopt_data_labels` takes the data file's English label (D-91).

Joins are made on codes, never on names.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
from collections.abc import Iterable, Mapping
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import polars as pl

from agrinexus import __version__
from agrinexus.archive import ArchiveLimits, open_member
from agrinexus.faostat import CatalogueEntry, SourceChanged, _safe_segment, domain_dir, parse_catalogue
from agrinexus.net import Http, redact
from agrinexus.parse import clean_code, clean_m49
from agrinexus.registry import FaostatDomain, FaostatSource

MAX_CATALOGUE_BYTES = 5 * 1024 * 1024
KINDS = ("areas", "items", "elements", "flags")
# Member-name endings of the code lists, after the archive's language marker (``_E_`` or ``_F_``).
MEMBERS = {
    "en": {
        "areas": "AreaCodes.csv",
        "items": "ItemCodes.csv",
        "elements": "Elements.csv",
        "flags": "Flags.csv",
    },
    "fr": {
        "areas": "Codezones.csv",
        "items": "CodeProduits.csv",
        "elements": "Éléments.csv",
        "flags": "Symboles.csv",
    },
}
LANG_MARKER = {"en": "_E_", "fr": "_F_"}
# Archives without an item list (M4-01, ``item_column`` in config/sources.yaml): the code and label
# columns of each language's data file that name what a series measures. ET has only months, seasons,
# and the meteorological year; FAO publishes their labels in the data files and in no code list.
DATA_ITEM_COLUMNS = {"Months Code": {"en": ("Months Code", "Months"), "fr": ("Code Mois", "Mois")}}
DATA_MEMBER_SUFFIX = {"en": "_E_All_Data_(Normalized).csv", "fr": "_F_Toutes_les_Données_(Normalisé).csv"}
MAX_DATA_FETCH = 32 * 1024 * 1024


class LabelError(ValueError):
    """A code list is missing or unreadable."""


def display_label(text: str) -> str:
    """The label as the data file and website write it (see the module docstring)."""
    return " ".join(text.replace("; ", ", ").split())


@dataclass(frozen=True)
class CodeList:
    """One code list: code -> label (display form), plus M49 codes for areas."""

    labels: dict[str, str]
    m49: dict[str, str | None] = field(default_factory=dict)


def parse_code_list(body: bytes, kind: str) -> CodeList:
    """First column is the code and last column the label; areas also carry an M49 column."""
    try:
        text = body.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise LabelError(f"{kind} code list is not UTF-8") from exc
    rows = list(csv.reader(io.StringIO(text)))
    if len(rows) < 2:
        raise LabelError(f"{kind} code list is empty")
    header = [h.strip() for h in rows[0]]
    m49_col = next((i for i, h in enumerate(header) if "M49" in h), None)
    if kind == "areas" and m49_col is None:
        raise LabelError("area code list has no M49 column")
    labels: dict[str, str] = {}
    m49: dict[str, str | None] = {}
    for row in rows[1:]:
        if not row or not row[0].strip():
            continue
        if len(row) != len(header):
            raise LabelError(f"{kind} code list row has {len(row)} cells, header has {len(header)}")
        code = (clean_code(row[0]) if kind != "flags" else row[0].strip()) or ""
        if code in labels:
            raise LabelError(f"{kind} code {code} is listed twice")
        labels[code] = display_label(row[-1].strip())
        if m49_col is not None:
            m49[code] = clean_m49(row[m49_col])
    return CodeList(labels, m49)


@dataclass(frozen=True)
class Labels:
    """Code lists in both languages for one domain."""

    en: dict[str, CodeList]
    fr: dict[str, CodeList]
    fr_receipt: LabelReceipt | None = None

    def label(self, kind: str, code: str) -> dict[str, str] | None:
        en = self.en[kind].labels.get(code)
        fr = self.fr[kind].labels.get(code)
        return {"en": en, "fr": fr} if en and fr else None


def _member_for(names: list[str], lang: str, kind: str) -> str:
    suffix = LANG_MARKER[lang] + MEMBERS[lang][kind]
    found = [n for n in names if n.endswith(suffix)]
    if len(found) != 1:
        raise LabelError(f"expected one member ending {suffix!r}, found {found}")
    return found[0]


def item_list_from_rows(rows: Iterable[list[str]], header: list[str], code_col: str, label_col: str) -> bytes:
    """A two-column code list (``code,label``) built from a data file's rows, for an archive with no item
    list. Every code must carry one label throughout; a code with two labels is an error, never a choice.
    """
    try:
        c, lab = header.index(code_col), header.index(label_col)
    except ValueError as exc:
        raise LabelError(f"data file has no {code_col!r} and {label_col!r} columns") from exc
    seen: dict[str, str] = {}
    for row in rows:
        code, label = row[c].strip(), row[lab].strip()
        if seen.setdefault(code, label) != label:
            raise LabelError(f"{code_col} {code} has two labels in the data file: {seen[code]!r}, {label!r}")
    if not seen:
        raise LabelError(f"data file has no {code_col} values")
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow([code_col, label_col])
    for code in sorted(seen, key=lambda k: (len(k), k)):
        writer.writerow([code, seen[code]])
    return out.getvalue().encode("utf-8")


def english_code_lists(
    archive: Path,
    members: list[str],
    limits: ArchiveLimits,
    *,
    data_items: Iterable[tuple[str, str]] | None = None,
) -> dict[str, CodeList]:
    out = {}
    for kind in KINDS:
        if kind == "items" and data_items is not None:
            body = item_list_from_rows(
                (list(pair) for pair in data_items), ["Code", "Label"], "Code", "Label"
            )
            out[kind] = parse_code_list(body, kind)
            continue
        name = _member_for(members, "en", kind)
        with open_member(archive, name, limits) as fh:
            out[kind] = parse_code_list(fh.read(), kind)
    return out


def _folded(text: str) -> str:
    """The label with the code lists' lossy substitutions undone in both directions (see below)."""
    return " ".join(text.replace(";", ",").replace('"', "'").split())


LabelSource = pl.DataFrame | Mapping[str, Iterable[tuple[str, str]]]
_LABEL_COLUMNS = (("Area Code", "Area", "areas"), ("Item Code", "Item", "items"))


def _pairs(source: LabelSource, kind: str) -> Iterable[tuple[Any, Any]]:
    """(code, label) pairs of a data frame, or of the pairs collected by ``read_data_for_items``."""
    if isinstance(source, pl.DataFrame):
        code_col, label_col, _ = next(c for c in _LABEL_COLUMNS if c[2] == kind)
        return source.select([code_col, label_col]).unique().iter_rows()
    return source[kind]


def check_against_data(df: LabelSource, en: Mapping[str, CodeList]) -> list[str]:
    """English data-file labels that differ from their code-list label (should be none).

    Some code lists (TCL of 2026-07-24) write every ``,`` as ``;`` and every ``'`` as ``"``, so a label that
    really holds a semicolon (TCL item 1164: ``... dried or smoked; edible flours ...``) cannot be read
    back from them. Labels are therefore compared with those two pairs folded together; a label that
    differs in any other way is a problem. :func:`adopt_data_labels` then takes the data file's form.
    """
    problems = []
    for _, _, kind in _LABEL_COLUMNS:
        for code, label in _pairs(df, kind):
            listed = en[kind].labels.get(clean_code(code) or "")
            if listed is None or _folded(listed) != _folded(str(label)):
                problems.append(f"{kind}:{clean_code(code)}: data {label!r}, code list {listed!r}")
    return sorted(problems)


def adopt_data_labels(df: LabelSource, en: Mapping[str, CodeList]) -> tuple[dict[str, CodeList], list[str]]:
    """English code lists with the data file's label wherever the two differ only by the folded pairs.

    Call after :func:`check_against_data` has returned no problems. Returns the lists and the
    ``kind:code`` keys whose label was taken from the data file.
    """
    out = dict(en)
    adopted: list[str] = []
    for _, _, kind in _LABEL_COLUMNS:
        labels = dict(en[kind].labels)
        for code, label in _pairs(df, kind):
            key = clean_code(code) or ""
            data_form = " ".join(str(label).split())
            if key in labels and labels[key] != data_form and _folded(labels[key]) == _folded(data_form):
                labels[key] = data_form
                adopted.append(f"{kind}:{key}")
        out[kind] = CodeList(labels, en[kind].m49)
    return out, sorted(adopted)


# -- French code lists by range request -----------------------------------------------------------------


@dataclass
class LabelReceipt:
    source_id: str
    domain: str
    language: str
    dataset_name: str
    url: str
    catalogue_date_update: str | None
    retrieved_at_utc: str
    etag: str
    last_modified: str | None
    archive_bytes: int
    bytes_fetched: int
    version: str
    members: dict[str, dict[str, Any]]  # kind -> {member, file, sha256, bytes}
    pipeline_version: str = __version__

    def write(self, path: Path) -> None:
        path.write_text(json.dumps(asdict(self), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    @classmethod
    def read(cls, path: Path) -> LabelReceipt:
        return cls(**json.loads(path.read_text(encoding="utf-8")))


def labels_dir(data_dir: Path, domain: str, lang: str) -> Path:
    return domain_dir(data_dir, domain) / f"labels-{lang}"


def fetch_french(
    source: FaostatSource, domain: FaostatDomain, data_dir: Path, http: Http
) -> tuple[LabelReceipt, Path]:
    """Read the French code lists of one domain and save them with a receipt."""
    if not source.label_catalogues.get("fr"):
        raise LabelError("config/sources.yaml names no French catalogue (label_catalogues.fr)")
    body = http.get_bytes(source.label_catalogues["fr"], max_bytes=MAX_CATALOGUE_BYTES)
    try:
        catalogue = parse_catalogue(json.loads(body), source.allowed_hosts)
    except json.JSONDecodeError as exc:
        raise SourceChanged("FAOSTAT French catalogue is not valid JSON") from exc
    entry: CatalogueEntry | None = catalogue.get(domain.code)
    if entry is None:
        raise SourceChanged(f"{domain.code} is not listed in the French FAOSTAT catalogue")

    from agrinexus.remote_zip import read_members  # local import: keeps net-free tests light

    from_data = DATA_ITEM_COLUMNS.get(domain.item_column or "")
    kinds = [k for k in KINDS if not (from_data and k == "items")]
    wanted = {_suffix("fr", k) for k in kinds}
    got = read_members(http, entry.url, lambda name: any(name.endswith(s) for s in wanted))
    bodies = dict(got.members)
    fetched = got.bytes_fetched
    retrieved = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    files: dict[str, dict[str, Any]] = {}
    digest = hashlib.sha256()
    if from_data:
        member, body, n = _french_item_list(http, entry.url, got.all_members, from_data["fr"], got.etag)
        bodies[member] = body
        fetched += n
    for kind in KINDS:
        if from_data and kind == "items":
            member = next(m for m in bodies if m.endswith(DATA_MEMBER_SUFFIX["fr"]))
        else:
            member = _member_for(sorted(got.members), "fr", kind)
        data = bodies[member]
        parse_code_list(data, kind)  # refuse unreadable lists before saving anything
        sha = hashlib.sha256(data).hexdigest()
        digest.update(sha.encode())
        files[kind] = {"member": member, "file": f"{kind}.csv", "sha256": sha, "bytes": len(data)}
        if from_data and kind == "items":
            files[kind]["columns"] = list(from_data["fr"])
    date = (entry.date_update or "")[:10] or "undated"
    version = f"{date}_{digest.hexdigest()[:12]}"
    vdir = labels_dir(data_dir, domain.code, "fr") / _safe_segment(version)
    vdir.mkdir(parents=True, exist_ok=True)
    for f in files.values():
        (vdir / f["file"]).write_bytes(bodies[f["member"]])
    receipt = LabelReceipt(
        source_id=source.source_id,
        domain=domain.code,
        language="fr",
        dataset_name=entry.name,
        url=redact(entry.url),
        catalogue_date_update=entry.date_update,
        retrieved_at_utc=retrieved,
        etag=got.etag,
        last_modified=got.last_modified,
        archive_bytes=got.archive_bytes,
        bytes_fetched=fetched,
        version=version,
        members=files,
    )
    if not (vdir / "receipt.json").is_file():
        receipt.write(vdir / "receipt.json")
    else:
        receipt = LabelReceipt.read(vdir / "receipt.json")  # same bytes already saved: keep the first
    (vdir.parent / "latest.json").write_text(json.dumps({"version": version}) + "\n", encoding="utf-8")
    return receipt, vdir


def _french_item_list(
    http: Http, url: str, members: list[str], columns: tuple[str, str], etag: str
) -> tuple[str, bytes, int]:
    """The item list of an archive that has none, read from its French data file by range requests.

    The data member is decompressed as a stream and only the code and label columns are kept, so the
    file is never held whole. Returns the member name, the code list, and the bytes fetched.
    """
    import zipfile

    from agrinexus.remote_zip import RangeFile

    found = [m for m in members if m.endswith(DATA_MEMBER_SUFFIX["fr"])]
    if len(found) != 1:
        suffix = DATA_MEMBER_SUFFIX["fr"]
        raise LabelError(f"expected one French data member ending {suffix!r}, found {found}")
    fh = RangeFile(http, url, max_fetch=MAX_DATA_FETCH)
    if etag and fh.etag != etag:
        raise SourceChanged("the French archive changed between two reads")
    with zipfile.ZipFile(fh) as zf, zf.open(found[0]) as raw:
        reader = csv.reader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline=""))
        header = [h.strip() for h in next(reader)]
        body = item_list_from_rows(reader, header, *columns)
    return found[0], body, fh.fetched


def _suffix(lang: str, kind: str) -> str:
    return LANG_MARKER[lang] + MEMBERS[lang][kind]


def load_french(data_dir: Path, domain: str) -> tuple[LabelReceipt, dict[str, CodeList]]:
    """The newest saved French code lists, re-checked against their receipt."""
    base = labels_dir(data_dir, domain, "fr")
    pointer = base / "latest.json"
    if not pointer.is_file():
        raise LabelError(
            f"no French labels for {domain}; run `agrinexus fetch faostat --domain {domain} --labels fr`"
        )
    vdir = base / _safe_segment(json.loads(pointer.read_text(encoding="utf-8"))["version"])
    receipt = LabelReceipt.read(vdir / "receipt.json")
    out = {}
    for kind in KINDS:
        f = receipt.members[kind]
        data = (vdir / _safe_segment(f["file"])).read_bytes()
        if hashlib.sha256(data).hexdigest() != f["sha256"]:
            raise LabelError(f"saved French {kind} list for {domain} fails its checksum")
        out[kind] = parse_code_list(data, kind)
    return receipt, out
