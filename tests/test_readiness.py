import subprocess
import sys
from pathlib import Path

import pytest

HELPER = Path(__file__).resolve().parents[1] / "skills/delusional/readiness.py"


@pytest.mark.parametrize(("points", "score"), [
    ((0, 0, 0, 0), 0),
    ((25, 25, 25, 0), 75),
    ((25, 5, 25, 25), 80),
    ((25, 15, 25, 25), 90),
    ((25, 20, 25, 25), 95),
    ((25, 10, 25, 25), 85),
    ((25, 25, 25, 25), 100),
])
def test_readiness_label(points, score):
    result = subprocess.run(
        [sys.executable, str(HELPER), *map(str, points)], capture_output=True, text=True, check=True
    )
    lines = result.stdout.splitlines()
    assert lines[0] == f"Run · {score}/100 readiness"
    assert lines[1:] == (["Recommend Regenerate."] if score < 80 else [])


@pytest.mark.parametrize("points", [("95",), ("25", "25", "25", "21"), ("25", "25", "25", "-1")])
def test_rejects_non_rubric_values(points):
    result = subprocess.run([sys.executable, str(HELPER), *points], capture_output=True, text=True)
    assert result.returncode == 2
    assert not result.stdout
