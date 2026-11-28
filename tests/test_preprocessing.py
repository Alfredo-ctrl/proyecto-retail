import os
import sys

import cv2
import numpy as np
import pytest

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.models.detection import Detection
from backend.services.preprocessing import (
    build_clustering_features_from_history,
    build_regression_features,
    extract_crops,
    preprocess_image,
)


def _encode_image(ext: str, width: int = 80, height: int = 60) -> bytes:
    img = np.zeros((height, width, 3), dtype=np.uint8)
    img[:, :] = (40, 120, 200)
    ok, buf = cv2.imencode(ext, img)
    assert ok
    return buf.tobytes()


def test_preprocess_image_valid_png_and_jpg():
    for ext in (".png", ".jpg"):
        raw = _encode_image(ext, width=64, height=48)
        arr = preprocess_image(raw)
        assert isinstance(arr, np.ndarray)
        assert arr.shape == (48, 64, 3)
        assert arr.dtype == np.uint8


def test_preprocess_image_invalid_bytes_raises():
    with pytest.raises(ValueError):
        preprocess_image(b"esto no es una imagen")

    with pytest.raises(ValueError):
        preprocess_image(b"")


def test_extract_crops_clamps_and_resizes_small_boxes():
    img = np.zeros((100, 120, 3), dtype=np.uint8)
    dets = [
        Detection(bbox=(10, 20, 50, 70), score=0.9, class_id=0, class_name="Botella/Bebida"),
        Detection(bbox=(-5, 0, 3, 4), score=0.5, class_id=1, class_name="Caja/Cereal"),
    ]
    crops = extract_crops(img, dets, min_size=10)
    assert len(crops) == 2
    assert crops[0].shape == (50, 40, 3)
    assert crops[1].shape[0] >= 10 and crops[1].shape[1] >= 10


def test_build_regression_features_groups_by_sku():
    dets = [
        Detection(bbox=(10, 10, 40, 60), score=0.8, class_id=39, class_name="Botella/Bebida"),
        Detection(bbox=(50, 10, 80, 60), score=0.7, class_id=39, class_name="Botella/Bebida"),
        Detection(bbox=(10, 120, 40, 170), score=0.6, class_id=39, class_name="Botella/Bebida"),
        Detection(bbox=(20, 200, 90, 240), score=0.9, class_id=73, class_name="Caja/Cereal"),
    ]
    feats = build_regression_features(dets, image_height=300, image_width=200)
    assert set(feats.keys()) == {"Botella/Bebida", "Caja/Cereal"}

    bebida = feats["Botella/Bebida"]
    assert bebida.shape == (5,)
    assert bebida[0] == 3.0  # bbox_count
    assert bebida[1] == 90.0  # total_width_px (30 + 30 + 30)
    assert bebida[3] == 2.0  # num_rows (y=35 vs y=145)
    assert 0.0 <= bebida[4] <= 1.0


def test_build_clustering_features_from_history():
    empty_feats = build_clustering_features_from_history([])
    assert np.allclose(empty_feats, np.array([0.0, 0.0, 1.0, 0.0]))

    feats = build_clustering_features_from_history([5.0, 1.0, 4.0, 1.0], low_stock_threshold=2.0)
    assert feats.shape == (4,)
    assert feats[0] == pytest.approx(2.75)  # avg_stock
    assert feats[2] == pytest.approx(0.5)   # 2 de 4 bajo umbral
    assert feats[3] == pytest.approx(0.5)   # 2 transiciones normal -> bajo


def test_upload_validation_rules_when_app_dependencies_present():
    pytest.importorskip("yaml")
    from fastapi import HTTPException
    from backend.app import MAX_UPLOAD_BYTES, validate_upload_bytes, validate_upload_metadata

    validate_upload_metadata("estante.png", "image/png")
    validate_upload_bytes(_encode_image(".png"))

    with pytest.raises(HTTPException) as exc_ext:
        validate_upload_metadata("archivo.txt", "text/plain")
    assert exc_ext.value.status_code == 400

    with pytest.raises(HTTPException) as exc_mime:
        validate_upload_metadata("foto.png", "application/pdf")
    assert exc_mime.value.status_code == 400

    with pytest.raises(HTTPException) as exc_magic:
        validate_upload_bytes(b"not valid image bytes at all")
    assert exc_magic.value.status_code == 400

    with pytest.raises(HTTPException) as exc_size:
        validate_upload_bytes(b"\x89PNG\r\n\x1a\n" + b"0" * MAX_UPLOAD_BYTES)
    assert exc_size.value.status_code == 413
