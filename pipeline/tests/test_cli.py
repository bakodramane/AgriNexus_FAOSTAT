import subprocess
import sys

import pytest

from agrinexus import __version__
from agrinexus.cli import main


def test_version_matches_package_metadata(capsys: pytest.CaptureFixture[str]) -> None:
    with pytest.raises(SystemExit) as exit_info:
        main(["--version"])
    assert exit_info.value.code == 0
    assert capsys.readouterr().out.strip() == f"agrinexus {__version__}"


def test_runs_as_module_on_python_312() -> None:
    assert sys.version_info[:2] == (3, 12)
    result = subprocess.run(
        [sys.executable, "-m", "agrinexus.cli", "--help"], capture_output=True, text=True, check=True
    )
    assert "not an FAO product" in result.stdout


def test_sources_lists_the_register(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["sources"]) == 0
    out = capsys.readouterr().out
    assert (
        "QCL   L-01" in out and "layout inspected" in out and "unicef_jme" in out and "[unicef_sdmx]" in out
    )


def test_fetch_offline_registers_and_reports_json(tmp_path, capsys: pytest.CaptureFixture[str]) -> None:
    import json

    from conftest import fixture_zip

    inbox = tmp_path / "inbox"
    inbox.mkdir()
    built = fixture_zip(tmp_path, "FS")
    (inbox / built.name).write_bytes(built.read_bytes())
    code = main(
        ["fetch", "faostat", "--domain", "FS", "--input", str(inbox), "--data-dir", str(tmp_path / "d")]
    )
    line = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert code == 0 and line["status"] == "registered" and line["domain"] == "FS"


def test_fetch_exit_codes_for_quarantine_and_missing_files(
    tmp_path, capsys: pytest.CaptureFixture[str]
) -> None:
    from conftest import build_zip

    from agrinexus import registry

    rl = registry.faostat().domain("RL")
    inbox = tmp_path / "inbox"
    build_zip(inbox / rl.file, {rl.data_member: b"Value,Flag\r\n1,A\r\n"})
    args = ["fetch", "faostat", "--input", str(inbox), "--data-dir", str(tmp_path / "d")]
    assert main([*args, "--domain", "RL"]) == 2
    assert main([*args, "--domain", "QCL"]) == 3
    assert "quarantined" in capsys.readouterr().out


def test_release_fixtures_builds_and_rebuilds(tmp_path, capsys: pytest.CaptureFixture[str]) -> None:
    import json

    out = tmp_path / "releases"
    assert main(["release", "--fixtures", "--out", str(out)]) == 0
    first = json.loads(capsys.readouterr().out)
    assert first["status"] == "written" and first["counts"]["observations"] == 106
    assert (out / "current.json").is_file()
    assert main(["release", "--fixtures", "--out", str(out)]) == 0
    assert json.loads(capsys.readouterr().out)["status"] == "unchanged"


def test_release_requires_one_mode(capsys: pytest.CaptureFixture[str]) -> None:
    with pytest.raises(SystemExit) as exit_info:
        main(["release"])
    assert exit_info.value.code == 2
    err = capsys.readouterr().err
    assert "--fixtures" in err and "--config" in err
    with pytest.raises(SystemExit):
        main(["release", "--fixtures", "--config", "x.yaml"])


def test_real_release_without_fetched_inputs_is_a_source_problem(
    tmp_path, capsys: pytest.CaptureFixture[str]
) -> None:
    import json

    from agrinexus.registry import CONFIG_DIR

    config = CONFIG_DIR / "releases" / "2026-12-qcl-cereals-1.yaml"
    args = ["release", "--config", str(config), "--out", str(tmp_path / "r"), "--data-dir", str(tmp_path)]
    assert main(args) == 3
    out = json.loads(capsys.readouterr().out)
    assert out["status"] == "error" and "agrinexus fetch faostat --domain QCL" in out["reason"]
    assert not (tmp_path / "r" / "current.json").exists()


def test_fetch_faostat_needs_a_domain(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["fetch", "faostat"]) == 3
    assert "--domain is required" in capsys.readouterr().out
