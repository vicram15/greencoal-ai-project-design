import pandas as pd

from app.dataset import FEATURE_COLUMNS, TARGET_COLUMNS, generate_synthetic_coal_data, load_training_csv


def test_synthetic_data_is_deterministic_and_marked():
    first = generate_synthetic_coal_data(n_samples=120, seed=73)
    second = generate_synthetic_coal_data(n_samples=120, seed=73)
    pd.testing.assert_frame_equal(first, second)
    assert set(TARGET_COLUMNS).issubset(first.columns)
    assert first["dataset_source"].eq("SYNTHETIC_DEMONSTRATION_DATA").all()
    assert first[TARGET_COLUMNS].notna().all().all()


def test_features_do_not_include_prediction_targets():
    assert set(FEATURE_COLUMNS).isdisjoint(TARGET_COLUMNS)


def test_csv_loader_requires_all_target_assays(tmp_path):
    data = generate_synthetic_coal_data(n_samples=120, seed=9).drop(columns=["sulfur_pct"])
    path = tmp_path / "missing-target.csv"
    data.to_csv(path, index=False)
    try:
        load_training_csv(path)
    except ValueError as error:
        assert "sulfur_pct" in str(error)
    else:
        raise AssertionError("CSV loader accepted a dataset without a required target")
