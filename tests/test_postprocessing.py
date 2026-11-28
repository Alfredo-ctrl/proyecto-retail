import base64
import json
import os
import sys

import cv2
import numpy as np

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.models.detection import Detection
from backend.services.postprocessing import (
    build_response,
    build_response_v3,
    draw_detections,
    image_to_base64,
)


def test_draw_detections_draws_without_mutating_input():
    img = np.zeros((120, 160, 3), dtype=np.uint8)
    original = img.copy()
    dets = [
        Detection(bbox=(20, 30, 80, 90), score=0.87, class_id=39, class_name="Botella/Bebida"),
    ]

    annotated = draw_detections(img, dets, sku_names=["Botella/Bebida"], show_confidence=True)

    assert annotated.shape == img.shape
    assert annotated.dtype == np.uint8
    assert np.array_equal(img, original)
    assert not np.array_equal(annotated, original)


def test_image_to_base64_roundtrip():
    img = np.full((64, 64, 3), 128, dtype=np.uint8)
    b64 = image_to_base64(img)
    assert isinstance(b64, str) and len(b64) > 0

    decoded_bytes = base64.b64decode(b64)
    arr = cv2.imdecode(np.frombuffer(decoded_bytes, np.uint8), cv2.IMREAD_COLOR)
    assert arr is not None
    assert arr.shape == (64, 64, 3)


def test_build_response_serializes_numpy_to_native_json_types():
    dets = [
        Detection(
            bbox=(np.int64(10), np.int64(20), np.int64(50), np.int64(70)),
            score=np.float32(0.9123),
            class_id=np.int64(39),
            class_name="Botella/Bebida",
        ),
        Detection(
            bbox=(60, 20, 100, 70),
            score=0.75,
            class_id=39,
            class_name="Botella/Bebida",
        ),
    ]
    resp = build_response(
        detections=dets,
        sku_names=["Botella/Bebida", "Botella/Bebida"],
        sku_confidences=[np.float32(0.91), np.float32(0.75)],
        regression_results={"Botella/Bebida": np.float64(4.0)},
        cluster_results={"Botella/Bebida": np.int64(1)},
        cluster_labels={1: "Estable"},
        annotated_image_b64="abc123",
        processing_time=np.float32(0.42),
    )

    serialized = json.dumps(resp)
    parsed = json.loads(serialized)

    assert parsed["success"] is True
    assert parsed["total_detections"] == 2
    assert parsed["unique_skus"] == 1
    assert isinstance(parsed["processing_time_seconds"], float)
    assert isinstance(parsed["products"][0]["bbox"][0], int)
    assert parsed["summary"][0]["detection_count"] == 2


def test_build_response_v3_serializes_native_json_types():
    dets = [
        Detection(
            bbox=(np.int64(5), np.int64(15), np.int64(45), np.int64(75)),
            score=np.float32(0.84),
            class_id=np.int64(47),
            class_name="Manzana/Fruta",
        ),
    ]
    resp = build_response_v3(
        detections=dets,
        regression_results={"Manzana/Fruta": np.float64(2.0)},
        cluster_results={"Manzana/Fruta": np.int64(0)},
        cluster_labels={0: "Alta rotacion"},
        per_sku_occupancy={"Manzana/Fruta": np.float32(25.0)},
        shelf_metrics={"total_occupancy_pct": np.float32(25.0)},
        annotated_image_b64="xyz",
        processing_time=np.float32(0.15),
        suggest_action_fn=lambda occ, count: "OK" if count > 0 else "OOS",
    )

    serialized = json.dumps(resp)
    parsed = json.loads(serialized)

    assert parsed["success"] is True
    assert parsed["total_detections"] == 1
    assert parsed["unique_skus"] == 1
    assert parsed["shelf_metrics"]["total_occupancy_pct"] == 25.0
    assert parsed["shelf_metrics"]["low_stock_skus"] == 1
    assert parsed["summary"][0]["action"] == "OK"
    assert isinstance(parsed["products"][0]["occupancy_pct"], float)
