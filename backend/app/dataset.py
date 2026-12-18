"""Deterministic, explicitly synthetic coal-quality data generation and loading."""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

FEATURE_COLUMNS = [
    "fixed_carbon_pct",
    "volatile_matter_pct",
    "carbon_pct",
    "hydrogen_pct",
    "oxygen_pct",
    "nitrogen_pct",
    "bulk_density_g_cm3",
    "vitrinite_reflectance_pct",
    "mineral_matter_index",
]
TARGET_COLUMNS = ["gcv_kcal_kg", "ash_pct", "sulfur_pct", "moisture_pct"]
DATASET_SOURCE = "SYNTHETIC_DEMONSTRATION_DATA"


def generate_synthetic_coal_data(n_samples: int = 1800, seed: int = 20261218) -> pd.DataFrame:
    """Generate reproducible teaching data; values are not measured coal assays."""
    if not 100 <= n_samples <= 100_000:
        raise ValueError("n_samples must be between 100 and 100000")
    if not 0 <= seed <= 2**32 - 1:
        raise ValueError("seed must be between 0 and 4294967295")

    rng = np.random.default_rng(seed)
    rank = rng.beta(2.2, 2.0, n_samples)
    mineral_index = rng.beta(2.1, 4.7, n_samples) * 100
    sulfur_index = np.clip(0.55 * mineral_index + 25 * (1 - rank) + rng.normal(0, 4.0, n_samples), 0, 100)

    fixed_carbon = 31 + 54 * rank - 0.055 * mineral_index + rng.normal(0, 2.2, n_samples)
    volatile_matter = 50 - 24 * rank + 0.035 * mineral_index + rng.normal(0, 2.6, n_samples)
    carbon = 51 + 34 * rank - 0.08 * mineral_index + rng.normal(0, 1.8, n_samples)
    hydrogen = 3.7 + 2.6 * (1 - rank) + rng.normal(0, 0.22, n_samples)
    oxygen = 5.5 + 21 * (1 - rank) + 0.025 * mineral_index + rng.normal(0, 1.6, n_samples)
    nitrogen = 0.55 + 1.0 * rank + rng.normal(0, 0.16, n_samples)
    bulk_density = 1.08 + 0.47 * rank + 0.0015 * mineral_index + rng.normal(0, 0.035, n_samples)
    reflectance = 0.22 + 1.82 * rank + rng.normal(0, 0.11, n_samples)

    ash = np.clip(5.5 + 0.29 * mineral_index + 1.8 * (1 - rank) + rng.normal(0, 1.05, n_samples), 2, 45)
    sulfur = np.clip(0.12 + 0.021 * sulfur_index + 0.0018 * mineral_index + rng.normal(0, 0.06, n_samples), 0.03, 4.5)
    moisture = np.clip(2.3 + 8.2 * (1 - rank) + 0.010 * mineral_index + rng.normal(0, 0.75, n_samples), 1, 20)
    gcv = np.clip(
        3050 + 24 * fixed_carbon + 13 * volatile_matter + 8 * carbon + 115 * hydrogen
        - 18 * ash - 27 * moisture + rng.normal(0, 145, n_samples),
        2500,
        8500,
    )

    frame = pd.DataFrame(
        {
            "fixed_carbon_pct": np.clip(fixed_carbon, 5, 95),
            "volatile_matter_pct": np.clip(volatile_matter, 1, 75),
            "carbon_pct": np.clip(carbon, 10, 100),
            "hydrogen_pct": np.clip(hydrogen, 0.1, 15),
            "oxygen_pct": np.clip(oxygen, 0.1, 50),
            "nitrogen_pct": np.clip(nitrogen, 0.1, 10),
            "bulk_density_g_cm3": np.clip(bulk_density, 0.7, 2.5),
            "vitrinite_reflectance_pct": np.clip(reflectance, 0.1, 5.5),
            "mineral_matter_index": np.clip(mineral_index + rng.normal(0, 3.8, n_samples), 0, 100),
            "gcv_kcal_kg": gcv,
            "ash_pct": ash,
            "sulfur_pct": sulfur,
            "moisture_pct": moisture,
            "dataset_source": DATASET_SOURCE,
        }
    )

    # Sparse missing predictors exercise the imputation pipeline without hiding target labels.
    for column in FEATURE_COLUMNS:
        missing = rng.random(n_samples) < 0.012
        frame.loc[missing, column] = np.nan
    return frame


def load_training_csv(path: str | Path) -> pd.DataFrame:
    """Load a user-supplied CSV after strict column and target validation.

    The file's origin is not independently verified; operational authorization remains
    the data provider's responsibility.
    """
    csv_path = Path(path).expanduser().resolve()
    if not csv_path.is_file():
        raise FileNotFoundError(f"Training CSV does not exist: {csv_path}")
    frame = pd.read_csv(csv_path)
    if frame.columns.duplicated().any():
        raise ValueError("Training CSV contains duplicate column names")
    required = set(FEATURE_COLUMNS + TARGET_COLUMNS)
    missing_columns = sorted(required.difference(frame.columns))
    if missing_columns:
        raise ValueError(f"Training CSV is missing required columns: {', '.join(missing_columns)}")
    if len(frame) < 100:
        raise ValueError("At least 100 labeled assay rows are required")

    for column in FEATURE_COLUMNS + TARGET_COLUMNS:
        frame[column] = pd.to_numeric(frame[column], errors="coerce")
    frame = frame.dropna(subset=TARGET_COLUMNS).reset_index(drop=True)
    if len(frame) < 100:
        raise ValueError("At least 100 rows with all four target assays are required")
    frame["dataset_source"] = "USER_SUPPLIED_CSV_UNVERIFIED"
    return frame


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate a labeled synthetic coal quality CSV.")
    parser.add_argument("--samples", type=int, default=1800)
    parser.add_argument("--seed", type=int, default=20261218)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "data" / "synthetic_coal_quality.csv")
    args = parser.parse_args()
    frame = generate_synthetic_coal_data(args.samples, args.seed)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(args.output, index=False)
    print(f"Wrote {len(frame)} explicitly synthetic rows to {args.output}")


if __name__ == "__main__":
    main()
