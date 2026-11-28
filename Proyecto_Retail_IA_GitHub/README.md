# Retail Vision AI — Inventario de Estantes por Visión Computacional

Prototipo académico de visión computacional para auditoría de estantes en tiendas retail, desarrollado originalmente para **Samsung Innovation Campus** (Equipo Bisontitos).

## Qué hace hoy el proyecto

1. **API REST con FastAPI (`backend/app.py`)**:
   - Recibe una imagen de estante en `POST /api/infer` (valida extensión, `content-type: image/*`, magic bytes y límite de 10 MB).
   - Ejecuta `InferenceService` con `ClaheYoloDetector` (`backend/models/clahe_yolo_detector.py`): mejora de contraste **CLAHE** + **YOLOv8n** preentrenado en COCO (`data/weights/yolov8n.pt`) + mapeo manual de clases COCO a categorías de retail mexicano (`COCO_TO_RETAIL`).
   - Calcula ocupación del estante, estimación de unidades con el regresor (`data/weights/regressor.joblib`), agrupación por rotación (`data/weights/clustering.joblib`) y devuelve la imagen anotada en base64.
2. **Clasificador opcional sin entrenar**:
   - `config/config.yaml` no incluye pesos entrenados para `ProductClassifier` (`classifier_weights: null`) y sus etiquetas `Cereal_A`/`Bebida_A` son placeholders de demo. Por eso el pipeline activo usa directamente las clases detectadas por YOLOv8n mapeadas a retail.
3. **Detector multi-escala experimental (`backend/models/ensemble_detector.py`)**:
   - Implementa `EnsembleDetector` con fusión **WBF (Weighted Boxes Fusion)** y refinamiento geométrico por líneas de estante (`backend/services/shelf_analysis.py`).
4. **Demo 3D interactivo en Three.js**:
   - `Proyecto_Retail_IA_GitHub/3d-demo/`: versión extendida con datos precalculados por `real_detect.py` usando **YOLOv8-World v2** (`detection_data.json`, `real_inventory.json`, `shelf_products.json`) sobre 8 estantes.
   - `3d-demo/` (raíz): simulación visual standalone en el navegador.
5. **Presentación y reporte académico**:
   - `Proyecto_Retail_IA_GitHub/PRESENTACION/web/`: presentación interactiva del proyecto.
   - `Proyecto_Retail_IA_GitHub/reporte_proyecto.tex`: reporte técnico en LaTeX.

> **Nota de alcance:** En este repositorio no hay benchmarks medidos de mAP, precisión ni FPS, ni código integrado para NPU edge (la Raspberry Pi 5 se documenta como plataforma objetivo del diseño).

---

## Estructura del Proyecto

Actualmente el repositorio conserva una copia principal en raíz y el contenido extendido dentro de `Proyecto_Retail_IA_GitHub/`:

```
.
├── backend/
│   ├── app.py                             # API FastAPI (/api/health, /api/infer)
│   ├── models/
│   │   ├── clahe_yolo_detector.py         # ClaheYoloDetector (CLAHE + YOLOv8n + mapeo retail)
│   │   ├── ensemble_detector.py           # EnsembleDetector (WBF + multi-escala + shelf-aware)
│   │   ├── detection.py                   # ShelfDetector basico + dataclass Detection
│   │   ├── classification.py              # ProductClassifier (opcional, sin pesos en repo)
│   │   ├── advanced_classifier.py         # ProductClassifierAdvanced (opcional)
│   │   ├── regression.py                  # StockRegressor
│   │   ├── advanced_regressor.py          # StockQuantityRegressor (ensemble)
│   │   ├── clustering.py                  # SKUClustering (K-Means)
│   │   └── advanced_clustering.py         # SKUBehaviorClustering
│   └── services/
│       ├── preprocessing.py               # Decodificacion, crops y features
│       ├── advanced_preprocessing.py      # CLAHE, perspectiva, secciones
│       ├── postprocessing.py              # Dibujo de bboxes y respuesta JSON
│       ├── shelf_analysis.py              # Deteccion de lineas de estante
│       └── inference_service.py           # Pipeline de inferencia activo
├── config/
│   └── config.yaml                        # Configuracion central y rutas de pesos
├── data/
│   └── weights/
│       ├── yolov8n.pt                     # Pesos YOLOv8n COCO incluidos
│       ├── regressor.joblib               # Regresor de demo (datos sinteticos)
│       └── clustering.joblib              # Clustering de demo (datos sinteticos)
├── 3d-demo/                               # Simulacion 3D standalone en raiz
├── tests/
│   ├── test_preprocessing.py              # Tests unitarios de preprocesamiento
│   └── test_postprocessing.py             # Tests unitarios de postprocesamiento
├── Proyecto_Retail_IA_GitHub/
│   ├── 3d-demo/                           # Demo 3D con JSON reales de real_detect.py
│   ├── PRESENTACION/web/                  # Presentacion web interactiva
│   ├── training/                          # Scripts de entrenamiento con datos sinteticos
│   │   ├── classification_train.py
│   │   ├── regression_train.py
│   │   ├── clustering_train.py
│   │   ├── generate_synthetic_dataset.py
│   │   └── detection_train_v2.py
│   ├── real_detect.py                     # Genera JSONs de 3d-demo con YOLOv8-World v2
│   ├── run_detection.py                   # Variante con grid visual usando YOLOv8-World v2
│   ├── check_results.py                   # Utilidad para inspeccionar JSONs generados
│   └── reporte_proyecto.tex               # Reporte LaTeX del Samsung Innovation Campus
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── LICENSE
└── README.md
```

---

## Entrenamiento (Demo con Datos Sintéticos)

Los scripts dentro de `Proyecto_Retail_IA_GitHub/training/` son **demos educativos con datos sintéticos** y sus métricas no representan rendimiento en producción:

- `classification_train.py`: genera imágenes sintéticas con rectángulos y ruido por clase (`create_synthetic_dataset`).
- `regression_train.py`: genera targets simulados con una fórmula sintética (`bbox_count * units_per_bbox * num_rows * 0.7 + noise`) y entrena `regressor.joblib`.
- `clustering_train.py`: genera perfiles sintéticos de rotación de stock y entrena `clustering.joblib`.
- `generate_synthetic_dataset.py` y `detection_train_v2.py`: generan estantes sintéticos en formato YOLO y entrenan sobre ellos.

Para regenerar las detecciones reales del demo 3D con `Proyecto_Retail_IA_GitHub/real_detect.py`, se requieren los pesos `yolov8x-worldv2.pt` (no incluidos en el repo; Ultralytics los descarga en la primera ejecución si no están junto al script).

---

## Dataset SKU-110K (Referencia Externa)

El directorio `SKU-110K/` **no forma parte de este repositorio** y aquí no se ha ejecutado entrenamiento ni evaluación sobre SKU-110K. Si deseas descargar el dataset original para entrenar un detector propio de productos en estantes densos:

1. Visitar: https://github.com/eg4000/SKU110K_CVPR19
2. Descargar imágenes y anotaciones fuera del repositorio siguiendo las instrucciones de su autor.

---

## Instalación y Ejecución

### 1. Clonar y crear entorno virtual

```bash
git clone <url-del-repo>
cd proyecto-retail
python -m venv .venv
source .venv/bin/activate      # Linux/Mac
# .venv\Scripts\activate       # Windows
pip install -r requirements.txt
```

### 2. Backend FastAPI

```bash
uvicorn backend.app:app --host 0.0.0.0 --port 5000 --reload
```

Endpoints:
- `GET /api/health` — Estado del servidor y carga de modelos.
- `POST /api/infer` — Ejecuta el pipeline sobre una imagen (`png`, `jpg`, `jpeg`, `bmp`, `webp`, máximo 10 MB).

### 3. Demo 3D con datos reales

Por usar `fetch()` sobre archivos JSON locales, sirve `Proyecto_Retail_IA_GitHub/3d-demo/` con un servidor estático:

```bash
python -m http.server 8000 --directory Proyecto_Retail_IA_GitHub/3d-demo
```

Y abre `http://localhost:8000` en el navegador.

### 4. Docker

```bash
docker-compose up --build
```

---

## Tests

Las pruebas unitarias de preprocesamiento y postprocesamiento usan `pytest`:

```bash
pytest tests/ -q
```

---

## Tecnologías

- **Visión / ML**: YOLOv8 (Ultralytics), YOLOv8-World v2, OpenCV (CLAHE), PyTorch, scikit-learn, XGBoost, LightGBM, WBF (`ensemble-boxes`)
- **Backend**: Python, FastAPI, Uvicorn, PyYAML
- **Frontend**: Three.js, HTML5, CSS3, JavaScript
- **Infraestructura**: Docker, Docker Compose, pytest

---

## Autor y Licencia

- **Autor**: Alfredo Ramos Olivan (proyecto académico del Samsung Innovation Campus, Equipo Bisontitos).
- **Licencia**: [MIT](LICENSE)
