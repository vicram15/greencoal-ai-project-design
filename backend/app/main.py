"""FastAPI inference and guarded training endpoints for coal-quality models."""

from __future__ import annotations

import asyncio
import hmac
import json
import os
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from app.dataset import FEATURE_COLUMNS, TARGET_COLUMNS
from app.schemas import QualityPrediction, QualityPredictionRequest, QualityPredictionResponse, TrainingRequest
from app.train import DEFAULT_ARTIFACT_DIR, METRICS_FILENAME, MODEL_BUNDLE_FILENAME, train_from_source

ARTIFACT_DIR = Path(os.environ.get("COAL_MODEL_ARTIFACT_DIR", str(DEFAULT_ARTIFACT_DIR))).expanduser().resolve()
MODEL_PATH = ARTIFACT_DIR / MODEL_BUNDLE_FILENAME
METRICS_PATH = ARTIFACT_DIR / METRICS_FILENAME
TRAINING_LOCK = asyncio.Lock()

app = FastAPI(
    title="GreenCoal AI Model Service",
    version="0.1.0",
    description=(
        "Coal-quality regression service. Training and results are explicitly labeled synthetic unless "
        "an authorized assay CSV is supplied to the offline training CLI."
    ),
)
allowed_origins = [
    origin.strip()
    for origin in os.environ.get("COAL_CORS_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Training-Key"],
)


def _load_bundle() -> dict[str, Any]:
    if not MODEL_PATH.is_file():
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="No trained model bundle. Run a training job first.")
    try:
        # Only load artifacts written by this pipeline into the configured artifact directory.
        return joblib.load(MODEL_PATH)
    except (OSError, EOFError, ValueError, KeyError) as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Model bundle could not be loaded.") from exc


def _training_key_matches(x_training_key: str | None = Header(default=None, alias="X-Training-Key")) -> None:
    configured_key = os.environ.get("COAL_TRAINING_API_KEY")
    if not configured_key:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Remote training is disabled; configure COAL_TRAINING_API_KEY or use the offline CLI.")
    if x_training_key is None or not hmac.compare_digest(x_training_key, configured_key):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid training credential.")


@app.get("/v1/health")
def health() -> dict[str, Any]:
    trained = MODEL_PATH.is_file() and METRICS_PATH.is_file()
    return {
        "status": "ok",
        "service": "greencoal-model-api",
        "model_bundle_available": trained,
        "dataset_notice": "Demo training data are synthetic; replace with authorized assay records for operational use.",
    }


@app.get("/v1/models")
def model_report() -> dict[str, Any]:
    if not METRICS_PATH.is_file():
        return {"trained": False, "message": "No training report found. Use the training CLI or authenticated training endpoint."}
    try:
        report = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Training report could not be read.") from exc
    return {"trained": True, **report}


@app.post("/v1/training-runs", dependencies=[Depends(_training_key_matches)])
async def train_endpoint(request: TrainingRequest) -> dict[str, Any]:
    if TRAINING_LOCK.locked():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A training run is already in progress.")
    async with TRAINING_LOCK:
        return await run_in_threadpool(train_from_source, request.samples, request.seed, None, ARTIFACT_DIR)


@app.post("/v1/predict/coal-quality", response_model=QualityPredictionResponse)
def predict_quality(request: QualityPredictionRequest) -> QualityPredictionResponse:
    bundle = _load_bundle()
    if bundle.get("bundle_version") != 1 or bundle.get("feature_columns") != FEATURE_COLUMNS:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Model artifact schema is incompatible with this API version.")

    row = request.features.model_dump()
    input_frame = pd.DataFrame([{column: row[column] for column in FEATURE_COLUMNS}], columns=FEATURE_COLUMNS)
    predictions: dict[str, float] = {}
    selected_models: dict[str, str] = {}
    warnings: list[str] = []
    model_store = bundle["models"]
    best_by_target = bundle["best_model_by_target"]
    target_ranges = bundle["target_training_ranges"]

    for target in TARGET_COLUMNS:
        model_name = best_by_target[target] if request.model == "best" else request.model
        estimator = model_store.get(target, {}).get(model_name)
        if estimator is None:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Requested model is unavailable for target {target}.")
        value = float(estimator.predict(input_frame)[0])
        predictions[target] = value
        selected_models[target] = model_name
        bounds = target_ranges.get(target, {})
        if value < bounds.get("min", value) or value > bounds.get("max", value):
            warnings.append(f"{target} prediction lies outside the model's training-target range; review before use.")

    if bundle.get("dataset_source") == "SYNTHETIC_DEMONSTRATION_DATA":
        warnings.append("Model was trained on synthetic demonstration data, not measured or authorized plant assays.")
    return QualityPredictionResponse(
        predictions=QualityPrediction(**predictions),
        selected_models=selected_models,
        dataset_source=bundle.get("dataset_source", "UNKNOWN"),
        warnings=warnings,
        global_feature_importance=bundle.get("permutation_importance", {}),
        explanation="Feature importance is global holdout permutation importance, not SHAP and not a per-sample causal explanation.",
    )
