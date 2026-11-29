# Copyright (c) 2024-present Udayraj Deshmukh and other contributors
# SPDX-License-Identifier: MIT

"""Moderation output mode uses all bubble labels as CSV columns."""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING

from src.algorithm.template.template import Template
from src.tests.constants import RESULTS_CSV_PATH, SAMPLES_DIR
from src.tests.utils import extract_output_data, run_entry_point, setup_mocker_patches
from src.utils.parsing import open_config_with_defaults

if TYPE_CHECKING:
    import pytest


def test_moderation_mode_writes_results_with_all_labels(
    mocker, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    setup_mocker_patches(mocker)
    sample = SAMPLES_DIR / "experimental/8-sorting/alphabetical"
    work = tmp_path / "moderation"
    work.mkdir()
    for name in (
        "template.json",
        "config.json",
        "evaluation.json",
        "answer_key.csv",
        "JEE Mains OMR 1.jpg",
    ):
        src = sample / name
        if src.exists():
            (work / name).write_bytes(src.read_bytes())

    tuning_config = open_config_with_defaults(
        work / "config.json", {"outputMode": "default", "debug": False}
    )
    assert tuning_config.outputs.output_mode == "moderation"
    template = Template(work / "template.json", tuning_config)
    expected_columns = sorted(template.all_parsed_labels)

    monkeypatch.chdir(tmp_path)
    run_entry_point(work.relative_to(tmp_path), Path("outputs/moderation"))

    results = extract_output_data(tmp_path / "outputs/moderation" / RESULTS_CSV_PATH)
    assert "JEE Mains OMR 1.jpg" in set(results["file_id"])
    # Header row is written as the first data row; pandas promotes it to columns.
    response_columns = [
        col
        for col in results.columns
        if col not in {"file_id", "input_path", "output_path", "score"}
    ]
    assert response_columns == expected_columns
    # Alphabetical sample sorts DESC in default mode; moderation uses ascending.
    assert response_columns != template.output_columns
