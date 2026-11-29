"""Tests de la API y del mapeo COCO -> retail (proyecto-retail).

No se toca ningun modelo YOLO real: se testea la logica, el mapeo y la
API. Para las funciones del detector que no usan el modelo se crea la
instancia sin pasar por __init__ (ahi es donde se carga YOLO).

Para correr estos tests el archivo tiene que vivir en tests/ del repo,
o se puede apuntar al repo con la variable RETAIL_REPO_ROOT.
"""

import json
import os
import sys

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

REPO_ROOT = os.environ.get(
    "RETAIL_REPO_ROOT",
    os.path.abspath(os.path.join(os.path.dirname(__file__), "..")),
)
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

import backend.app as app_module  # noqa: E402
from backend.app import (  # noqa: E402
    _is_valid_extension,
    _is_valid_image_bytes,
    app,
    validate_upload_bytes,
    validate_upload_metadata,
)
from backend.models.clahe_yolo_detector import (  # noqa: E402
    COCO_TO_RETAIL,
    RETAIL_CATEGORIES,
    ClaheYoloDetector,
)
from backend.models.detection import Detection  # noqa: E402

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 20
JPG_BYTES = b"\xff\xd8\xff\xe0" + b"\x00" * 20


def _detector():
    # instancia sin __init__ para no cargar pesos de YOLO
    return ClaheYoloDetector.__new__(ClaheYoloDetector)


def _dets():
    return [
        Detection(bbox=(0, 0, 100, 100), score=0.9, class_id=39, class_name="Botella/Bebida"),
        Detection(bbox=(100, 0, 200, 50), score=0.8, class_id=39, class_name="Botella/Bebida"),
        Detection(bbox=(0, 100, 50, 200), score=0.7, class_id=47, class_name="Manzana/Fruta"),
    ]


def test_coco_mapping_covers_common_shelf_products():
    """Las clases que mas salen en un estante mapean a su nombre retail."""
    assert COCO_TO_RETAIL["bottle"] == "Botella/Bebida"
    assert COCO_TO_RETAIL["book"] == "Caja/Cereal"
    assert COCO_TO_RETAIL["banana"] == "Banana/Fruta"
    assert COCO_TO_RETAIL["apple"] == "Manzana/Fruta"
    assert COCO_TO_RETAIL["cup"] == "Vaso/Bebida"
    assert COCO_TO_RETAIL["bowl"] == "Bowl/Contenedor"
    assert COCO_TO_RETAIL["toothbrush"] == "Cepillo/Higiene"


def test_coco_mapping_keys_and_values_are_clean():
    """Claves en minusculas, valores no vacios y sin duplicados."""
    assert len(COCO_TO_RETAIL) >= 40
    assert all(isinstance(k, str) and k and k == k.lower() for k in COCO_TO_RETAIL)
    assert all(isinstance(v, str) and v.strip() for v in COCO_TO_RETAIL.values())
    assert len(set(COCO_TO_RETAIL.values())) == len(COCO_TO_RETAIL)


def test_coco_mapping_disjoint_from_excluded_classes():
    """Ninguna clase mapeada es de las que se filtran (personas, autos...)."""
    assert not (set(COCO_TO_RETAIL) & ClaheYoloDetector.EXCLUDE_CLASSES)
    assert "person" in ClaheYoloDetector.EXCLUDE_CLASSES
    assert "car" in ClaheYoloDetector.EXCLUDE_CLASSES


def test_retail_categories_only_reference_mapped_products():
    """Cada categoria agrupa solo nombres que existen en el mapeo."""
    assert set(RETAIL_CATEGORIES) <= set(COCO_TO_RETAIL.values())
    assert all(isinstance(v, str) and v for v in RETAIL_CATEGORIES.values())
    assert RETAIL_CATEGORIES["Botella/Bebida"] == "Bebidas"
    assert RETAIL_CATEGORIES["Caja/Cereal"] == "Cereales/Cajas"


def test_shelf_metrics_empty_and_full():
    """Ocupacion en [0, 100] y conteo correcto, tambien sin detecciones."""
    det = _detector()
    empty = det.compute_shelf_metrics([], img_h=200, img_w=200)
    assert empty["total_occupancy_pct"] == 0.0
    assert empty["products_detected"] == 0

    full = det.compute_shelf_metrics(_dets(), img_h=200, img_w=200)
    assert full["products_detected"] == 3
    assert 0 < full["total_occupancy_pct"] <= 100
    assert full["shelf_area_px"] == 200 * 200


def test_per_sku_occupancy_and_suggest_action():
    """La ocupacion por SKU suma por clase y las sugerencias siguen
    los umbrales del detector."""
    det = _detector()
    per_sku = det.compute_per_sku_occupancy(_dets(), img_w=200, img_h=200)
    assert per_sku["Botella/Bebida"] == pytest.approx(100.0)
    assert per_sku["Manzana/Fruta"] == pytest.approx(25.0)

    assert "Out of Stock" in det.suggest_action(0.0, 0)
    assert "critico" in det.suggest_action(10.0, 2)
    assert "bajo" in det.suggest_action(20.0, 2)
    assert "medio" in det.suggest_action(45.0, 5)
    assert "OK" in det.suggest_action(80.0, 10)


def test_health_endpoint():
    client = TestClient(app, raise_server_exceptions=False)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["version"] == "1.0.0"
    assert isinstance(body["models_loaded"], bool)


def test_infer_returns_503_when_models_not_loaded():
    """Sin modelos cargados /api/infer responde 503 antes de validar."""
    client = TestClient(app, raise_server_exceptions=False)
    resp = client.post(
        "/api/infer",
        files={"image": ("test.png", PNG_BYTES, "image/png")},
    )
    assert resp.status_code == 503


def test_upload_validation_rejects_bad_files(monkeypatch):
    """Extension, magic bytes, vacio y tamano se validan antes de inferir."""
    assert _is_valid_extension("foto.png")
    assert _is_valid_extension("foto.JPG")
    assert not _is_valid_extension("foto.exe")
    assert not _is_valid_extension("sin_extension")

    assert _is_valid_image_bytes(PNG_BYTES)
    assert _is_valid_image_bytes(JPG_BYTES)
    assert not _is_valid_image_bytes(b"esto no es una imagen")
    assert not _is_valid_image_bytes(b"")

    with pytest.raises(HTTPException) as exc:
        validate_upload_metadata("foto.exe", "image/png")
    assert exc.value.status_code == 400

    with pytest.raises(HTTPException) as exc:
        validate_upload_metadata("foto.png", "application/pdf")
    assert exc.value.status_code == 400

    with pytest.raises(HTTPException):
        validate_upload_bytes(b"")
    with pytest.raises(HTTPException):
        validate_upload_bytes(b"no es imagen")

    monkeypatch.setattr(app_module, "MAX_UPLOAD_BYTES", 10)
    with pytest.raises(HTTPException) as exc:
        validate_upload_bytes(PNG_BYTES + b"\x00" * 100)
    assert exc.value.status_code == 413


def test_detection_data_json_structure():
    """El detection_data.json del demo 3D es consistente: conteos,
    confianzas en [0, 1] y bboxes dentro de la imagen."""
    path = os.path.join(REPO_ROOT, "3d-demo", "detection_data.json")
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    assert len(data) >= 5
    for category, info in data.items():
        assert info["total_detections"] == len(info["detections"]), category
        assert info["catalog_total"] >= 0
        w, h = info["image_size"]
        assert w > 0 and h > 0
        for det in info["detections"]:
            x1, y1, x2, y2 = det["bbox"]
            assert 0 <= x1 < x2 <= w, (category, det["bbox"])
            assert 0 <= y1 < y2 <= h, (category, det["bbox"])
            assert 0.0 <= det["confidence"] <= 1.0
            assert det["class"] and det["product_name"]
        if info["detections"]:
            avg = sum(d["confidence"] for d in info["detections"]) / len(info["detections"])
            assert abs(avg - info["avg_confidence"]) < 0.02


def test_config_weights_file_exists():
    """Los pesos que marca la config existen en el repo."""
    import yaml

    with open(os.path.join(REPO_ROOT, "config", "config.yaml"), encoding="utf-8") as f:
        config = yaml.safe_load(f)
    weights = config["paths"]["yolo_weights"]
    assert os.path.isfile(os.path.join(REPO_ROOT, weights))
    assert config["api"]["max_upload_mb"] == 10
    assert "png" in config["api"]["allowed_extensions"]
