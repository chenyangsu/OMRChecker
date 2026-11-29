# Copyright (c) 2024-present Udayraj Deshmukh and other contributors
# SPDX-License-Identifier: MIT

import ctypes.util
from importlib.util import find_spec

import pytest

from src.tests.utils import assert_image_snapshot

requires_easyocr = pytest.mark.skipif(
    find_spec("easyocr") is None, reason="easyocr extra not installed"
)
requires_zbar = pytest.mark.skipif(
    ctypes.util.find_library("zbar") is None, reason="native zbar not installed"
)


def sample(path, checked_dir=None, image_names=(), marks=()):
    return pytest.param(path, checked_dir, image_names, id=path, marks=marks)


SAMPLES = [
    sample("1-mobile-camera"),
    sample("2-omr-marker", "ScanBatch1/CheckedOMRs", ["camscanner-1.jpg"]),
    sample("3-answer-key/bonus-marking"),
    sample(
        "3-answer-key/bonus-marking-grouping",
        "CheckedOMRs",
        ["IMG_20201116_143512.jpg"],
    ),
    sample("3-answer-key/using-csv"),
    sample("3-answer-key/using-image"),
    sample("3-answer-key/using-image-grouping", "CheckedOMRs", ["angle-1.jpg"]),
    sample("3-answer-key/conditional-sets"),
    sample("3-answer-key/weighted-answers"),
    sample("experimental/1-timelines-and-dots/four-dots"),
    sample("experimental/1-timelines-and-dots/two-dots-one-line"),
    sample("experimental/1-timelines-and-dots/two-lines"),
    sample("experimental/1-timelines-and-dots/warp-on-points"),
    sample("experimental/2-template-shifts"),
    sample("experimental/3-feature-based-alignment"),
    sample("experimental/4-doc-refine/crop-curved"),
    sample("experimental/5-ocr", marks=requires_easyocr),
    sample("experimental/6-qrcode", marks=requires_zbar),
    sample("experimental/8-sorting/alphabetical"),
    sample("experimental/9-pdf"),
    sample("community/Antibodyy"),
    sample("community/celin-mampilly"),
    sample("community/DomBrzezinski"),
    sample("community/EricSoOSU"),
    sample("community/ibrahimkilic"),
    sample("community/Sandeep-1507"),
    sample("community/Shamanth"),
    sample("community/UmarFarootAPS"),
    sample("community/JoyChopra1298"),
    sample("community/dxuian"),
    sample("community/samuelIkoli"),
    sample("community/UPSC-mock"),
]


@pytest.mark.parametrize(("sample_path", "checked_dir", "image_names"), SAMPLES)
def test_run_sample(
    run_sample, mocker, snapshot, image_snapshot, sample_path, checked_dir, image_names
) -> None:
    sample_outputs, output_dir = run_sample(mocker, sample_path)
    assert snapshot == sample_outputs

    # Note: image snapshots are updated using the --image-snapshot-update flag
    for image_name in image_names:
        checked_images_dir = output_dir / checked_dir
        assert_image_snapshot(checked_images_dir, image_name, image_snapshot)
        assert_image_snapshot(
            checked_images_dir, f"colored/{image_name}", image_snapshot
        )
