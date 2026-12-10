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
