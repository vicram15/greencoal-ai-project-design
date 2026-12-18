"""Leakage-safe coal-quality model training and evaluation CLI."""

from __future__ import annotations

import argparse
import hashlib
import json
import platform
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn
import xgboost
from sklearn.compose import TransformedTargetRegressor
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_absolute_percentage_error, mean_squared_error, r2_score
from sklearn.model_selection import GridSearchCV, KFold, train_test_split
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestRegressor
from xgboost import XGBRegressor

from app.dataset import DATASET_SOURCE, FEATURE_COLUMNS, TARGET_COLUMNS, generate_synthetic_coal_data, load_training_csv

DEFAULT_SEED = 20261218
DEFAULT_ARTIFACT_DIR = Path(__file__).resolve().parents[1] / "artifacts"
MODEL_BUNDLE_FILENAME = "coal_quality_bundle.joblib"
METRICS_FILENAME = "metrics.json"


def _model_searches(seed: int) -> dict[str, tuple[Any, dict[str, list[Any]], bool]]:
    """Estimator, training-only search space, and whether features need scaling."""
    return {
        "linear_regression": (LinearRegression(), {}, True),
        "random_forest": (
            RandomForestRegressor(random_state=seed, n_jobs=1),
            {"model__n_estimators": [120], "model__max_depth": [None, 12], "model__min_samples_leaf": [1, 2]},
            False,
        ),
        "xgboost": (
            XGBRegressor(
                objective="reg:squarederror",
                eval_metric="rmse",
                random_state=seed,
                n_jobs=1,
                verbosity=0,
                tree_method="hist",
            ),
            {"model__n_estimators": [140], "model__max_depth": [3, 5], "model__learning_rate": [0.04], "model__subsample": [0.9]},
            False,
        ),
        "mlp": (
            TransformedTargetRegressor(
                regressor=MLPRegressor(
                    random_state=seed,
                    max_iter=900,
                    early_stopping=True,
                    validation_fraction=0.15,
                    n_iter_no_change=30,
                    learning_rate_init=0.003,
                ),
                transformer=StandardScaler(),
            ),
            {"model__regressor__hidden_layer_sizes": [(64, 32), (96,)], "model__regressor__alpha": [0.0001, 0.01]},
            True,
        ),
    }


def _pipeline(estimator: Any, scale: bool) -> Pipeline:
    return Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median", keep_empty_features=True)),
            ("scaler", StandardScaler() if scale else "passthrough"),
            ("model", estimator),
        ]
    )


def _mape_percent(actual: np.ndarray, predicted: np.ndarray) -> float:
    nonzero = np.abs(actual) > 1e-8
    if not np.any(nonzero):
        return float("nan")
    return float(mean_absolute_percentage_error(actual[nonzero], predicted[nonzero]) * 100)


def train_models(
    frame: pd.DataFrame,
    output_dir: str | Path = DEFAULT_ARTIFACT_DIR,
    seed: int = DEFAULT_SEED,
    cv_splits: int = 3,
) -> dict[str, Any]:
    """Fit four model families, tune on training folds, and evaluate once on held-out data."""
    if not 3 <= cv_splits <= 10:
        raise ValueError("cv_splits must be between 3 and 10")
    missing = sorted(set(FEATURE_COLUMNS + TARGET_COLUMNS).difference(frame.columns))
    if missing:
        raise ValueError(f"Training frame is missing required columns: {', '.join(missing)}")
    if len(frame) < 100:
        raise ValueError("At least 100 labeled rows are required for a train/test split")

    features = frame[FEATURE_COLUMNS].copy()
    targets = frame[TARGET_COLUMNS].copy()
    if targets.isna().any().any():
        raise ValueError("Target assay columns cannot contain missing values")
    if not np.isfinite(targets.to_numpy(dtype=float)).all():
        raise ValueError("Target assay columns must contain finite numbers")

    # Split rows before fitting any transformer. Imputation and scaling live inside each
    # cross-validation pipeline, so neither the test set nor held-out folds influence them.
    x_train, x_test, y_train, y_test = train_test_split(
        features, targets, test_size=0.2, random_state=seed, shuffle=True
    )
    folds = KFold(n_splits=cv_splits, shuffle=True, random_state=seed)
    searches = _model_searches(seed)
    model_store: dict[str, dict[str, Pipeline]] = {target: {} for target in TARGET_COLUMNS}
    metrics: list[dict[str, Any]] = []
    best_models: dict[str, str] = {}
    importance_by_target: dict[str, list[dict[str, Any]]] = {}
    target_ranges = {
        target: {"min": float(y_train[target].min()), "max": float(y_train[target].max())}
        for target in TARGET_COLUMNS
    }

    for target in TARGET_COLUMNS:
        cv_candidates: list[tuple[float, str, GridSearchCV]] = []
        for model_name, (estimator, parameter_grid, scale) in searches.items():
            search = GridSearchCV(
                estimator=_pipeline(estimator, scale),
                param_grid=parameter_grid,
                scoring="neg_root_mean_squared_error",
                cv=folds,
                refit=True,
                n_jobs=1,
                error_score="raise",
                return_train_score=False,
            )
            started = time.perf_counter()
            search.fit(x_train, y_train[target])
            fit_seconds = time.perf_counter() - started
            prediction = search.best_estimator_.predict(x_test)
            actual = y_test[target].to_numpy(dtype=float)
            model_store[target][model_name] = search.best_estimator_
            cv_rmse = float(-search.best_score_)
            metrics.append(
                {
                    "target": target,
                    "algorithm": model_name,
                    "r2": float(r2_score(actual, prediction)),
                    "rmse": float(np.sqrt(mean_squared_error(actual, prediction))),
                    "mae": float(mean_absolute_error(actual, prediction)),
                    "mape_percent": _mape_percent(actual, prediction),
                    "cv_rmse": cv_rmse,
                    "best_params": search.best_params_,
                    "fit_seconds": round(fit_seconds, 3),
                    "holdout_rows": len(actual),
                }
            )
            cv_candidates.append((cv_rmse, model_name, search))

        # Choose the per-target champion from training-fold CV only, never from hold-out scores.
        _, champion_name, champion_search = min(cv_candidates, key=lambda item: item[0])
        best_models[target] = champion_name
        importance = permutation_importance(
            champion_search.best_estimator_,
            x_test,
            y_test[target],
            scoring="neg_root_mean_squared_error",
            n_repeats=4,
            random_state=seed,
            n_jobs=1,
        )
        importance_by_target[target] = [
            {"feature": FEATURE_COLUMNS[index], "importance_mean": float(value), "importance_std": float(importance.importances_std[index])}
            for index, value in sorted(enumerate(importance.importances_mean), key=lambda pair: pair[1], reverse=True)
        ]

    source_values = frame.get("dataset_source", pd.Series(["UNSPECIFIED_DATASET"])).dropna().unique().tolist()
    dataset_source = str(source_values[0]) if len(source_values) == 1 else "MIXED_OR_UNSPECIFIED_DATASET"
    csv_digest = hashlib.sha256(frame.to_csv(index=False, float_format="%.10g").encode("utf-8")).hexdigest()
    trained_at = datetime.now(timezone.utc).isoformat()
    report: dict[str, Any] = {
        "report_version": 1,
        "trained_at_utc": trained_at,
        "dataset": {
            "source": dataset_source,
            "rows": len(frame),
            "sha256": csv_digest,
            "synthetic_notice": "Synthetic teaching data are not measured assays and cannot establish plant or publication performance.",
        },
        "split": {
            "method": "80/20 shuffled holdout; deterministic random seed",
            "seed": seed,
            "train_rows": len(x_train),
            "test_rows": len(x_test),
            "cv": f"{cv_splits}-fold shuffled KFold on training rows only",
            "feature_columns": FEATURE_COLUMNS,
            "target_columns": TARGET_COLUMNS,
            "leakage_controls": [
                "Holdout split occurs before model fitting.",
                "Imputation and scaling are fitted inside each CV fold via sklearn Pipeline.",
                "Targets are excluded from the feature allowlist.",
                "Champion selection uses training-fold CV RMSE, not holdout metrics.",
            ],
        },
        "environment": {"python": platform.python_version(), "scikit_learn": sklearn.__version__, "xgboost": xgboost.__version__},
        "best_model_by_target": best_models,
        "target_training_ranges": target_ranges,
        "metrics": metrics,
        "best_model_permutation_importance": importance_by_target,
    }
    bundle = {
        "bundle_version": 1,
        "trained_at_utc": trained_at,
        "dataset_source": dataset_source,
        "feature_columns": FEATURE_COLUMNS,
        "target_columns": TARGET_COLUMNS,
        "best_model_by_target": best_models,
        "target_training_ranges": target_ranges,
        "models": model_store,
        "permutation_importance": importance_by_target,
    }

    destination = Path(output_dir).resolve()
    destination.mkdir(parents=True, exist_ok=True)
    model_path = destination / MODEL_BUNDLE_FILENAME
    metrics_path = destination / METRICS_FILENAME
    temporary_model_path = destination / f".{MODEL_BUNDLE_FILENAME}.tmp"
    temporary_metrics_path = destination / f".{METRICS_FILENAME}.tmp"
    joblib.dump(bundle, temporary_model_path, compress=3)
    temporary_metrics_path.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    temporary_model_path.replace(model_path)
    temporary_metrics_path.replace(metrics_path)
    return report


def train_from_source(
    samples: int = 1800,
    seed: int = DEFAULT_SEED,
    input_csv: str | Path | None = None,
    output_dir: str | Path = DEFAULT_ARTIFACT_DIR,
) -> dict[str, Any]:
    if input_csv:
        frame = load_training_csv(input_csv)
    else:
        frame = generate_synthetic_coal_data(samples, seed)
    return train_models(frame, output_dir=output_dir, seed=seed)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train and compare coal-quality regression models.")
    parser.add_argument("--samples", type=int, default=1800, help="Synthetic dataset size (100-100000).")
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    parser.add_argument("--input-csv", type=Path, help="Authorized CSV with explicit feature and target columns; omit to generate synthetic data.")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_ARTIFACT_DIR)
    args = parser.parse_args()
    report = train_from_source(args.samples, args.seed, args.input_csv, args.output_dir)
    print(json.dumps({
        "dataset": report["dataset"],
        "split": report["split"],
        "best_model_by_target": report["best_model_by_target"],
        "metrics": report["metrics"],
        "metrics_path": str(Path(args.output_dir).resolve() / METRICS_FILENAME),
    }, indent=2))


if __name__ == "__main__":
    main()
