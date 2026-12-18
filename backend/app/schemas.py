from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class CoalQualityFeatures(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fixed_carbon_pct: float | None = Field(default=None, ge=5, le=95)
    volatile_matter_pct: float | None = Field(default=None, ge=1, le=75)
    carbon_pct: float | None = Field(default=None, ge=10, le=100)
    hydrogen_pct: float | None = Field(default=None, ge=0.1, le=15)
    oxygen_pct: float | None = Field(default=None, ge=0.1, le=50)
    nitrogen_pct: float | None = Field(default=None, ge=0.1, le=10)
    bulk_density_g_cm3: float | None = Field(default=None, ge=0.7, le=2.5)
    vitrinite_reflectance_pct: float | None = Field(default=None, ge=0.1, le=5.5)
    mineral_matter_index: float | None = Field(default=None, ge=0, le=100)

    @model_validator(mode="after")
    def require_enough_observations(self) -> "CoalQualityFeatures":
        present = sum(value is not None for value in self.model_dump().values())
        if present < 4:
            raise ValueError("At least four measured predictor fields are required")
        return self


class QualityPredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    features: CoalQualityFeatures
    model: Literal["best", "linear_regression", "random_forest", "xgboost", "mlp"] = "best"


class TrainingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    samples: int = Field(default=1800, ge=100, le=10000)
    seed: int = Field(default=20261218, ge=0, le=2**32 - 1)


class QualityPrediction(BaseModel):
    gcv_kcal_kg: float
    ash_pct: float
    sulfur_pct: float
    moisture_pct: float


class QualityPredictionResponse(BaseModel):
    predictions: QualityPrediction
    selected_models: dict[str, str]
    dataset_source: str
    warnings: list[str]
    global_feature_importance: dict[str, list[dict[str, float | str]]]
    explanation: str
