import math
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.dataset import FEATURE_COLUMNS
from app.main import MODEL_PATH, app

client = TestClient(app)


def test_health_endpoint_is_available():
    response = client.get("/v1/health")
    assert response.status_code == 200
    assert response.json()["service"] == "greencoal-model-api"


def test_training_endpoint_fails_closed_without_key(monkeypatch):
    monkeypatch.delenv("COAL_TRAINING_API_KEY", raising=False)
    response = client.post("/v1/training-runs", json={"samples": 100, "seed": 5})
    assert response.status_code == 503


def test_training_endpoint_rejects_wrong_key(monkeypatch):
    monkeypatch.setenv("COAL_TRAINING_API_KEY", "test-only-secret")
    response = client.post(
        "/v1/training-runs",
        headers={"X-Training-Key": "wrong-secret"},
        json={"samples": 100, "seed": 5},
    )
    assert response.status_code == 401


def test_training_endpoint_accepts_valid_key(monkeypatch):
    monkeypatch.setenv("COAL_TRAINING_API_KEY", "test-only-secret")
    called = {}

    def fake_training(samples, seed, input_csv, output_dir):
        called.update(samples=samples, seed=seed, input_csv=input_csv, output_dir=output_dir)
        return {"trained": True, "dataset": {"source": "SYNTHETIC_TEST"}}

    monkeypatch.setattr("app.main.train_from_source", fake_training)
    response = client.post(
        "/v1/training-runs",
        headers={"X-Training-Key": "test-only-secret"},
        json={"samples": 100, "seed": 5},
    )
    assert response.status_code == 200
    assert response.json()["trained"] is True
    assert called["samples"] == 100
    assert called["seed"] == 5


def test_prediction_rejects_unrecognized_model():
    response = client.post(
        "/v1/predict/coal-quality",
        json={"model": "made_up_model", "features": {"carbon_pct": 72, "oxygen_pct": 15, "fixed_carbon_pct": 61, "hydrogen_pct": 4.5}},
    )
    assert response.status_code == 422


@pytest.mark.parametrize("model_name", ["linear_regression", "random_forest", "xgboost", "mlp"])
def test_serialized_model_predicts_synthetic_assay(model_name):
    if not MODEL_PATH.is_file():
        pytest.skip("Run the training pipeline before testing serialized inference")
    sample_path = Path(__file__).resolve().parents[1] / "data" / "synthetic_coal_quality.csv"
    sample = pd.read_csv(sample_path).dropna(subset=FEATURE_COLUMNS).iloc[0]
    features = {column: float(sample[column]) for column in FEATURE_COLUMNS}
    response = client.post(
        "/v1/predict/coal-quality",
        json={"model": model_name, "features": features},
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["dataset_source"] == "SYNTHETIC_DEMONSTRATION_DATA"
    assert set(result["predictions"]) == {"gcv_kcal_kg", "ash_pct", "sulfur_pct", "moisture_pct"}
    assert all(math.isfinite(value) for value in result["predictions"].values())
    assert set(result["selected_models"].values()) == {model_name}
