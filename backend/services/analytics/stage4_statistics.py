"""
Stage 4: Rigorous Statistical Analysis & Outlier Engine
Performs complete univariate calculations, central tendency, dispersion, higher-order moments,
distribution estimation, and multi-strategy outlier detection.
"""

import math
from typing import Any, Dict, Optional

import numpy as np
import pandas as pd
from scipy import stats as sp_stats


def compute_shannon_entropy(series: pd.Series, num_bins: int = 15) -> float:
    """Computes Shannon entropy across continuous numerical distribution."""
    clean = series.dropna().to_numpy()
    if len(clean) <= 1:
        return 0.0
    counts, _ = np.histogram(clean, bins=num_bins)
    probs = counts / np.sum(counts)
    probs = probs[probs > 0]
    return float(-np.sum(probs * np.log2(probs)))


def compute_column_statistics(
    series: pd.Series,
    outlier_strategy: str = "iqr",
    outlier_threshold: float = 1.5
) -> dict[str, Any] | None:
    """
    Computes rigorous univariate statistical metrics for a single numeric column.
    """
    clean = pd.to_numeric(series, errors='coerce').dropna()
    n = len(clean)
    if n == 0:
        return None

    arr = clean.to_numpy(dtype=float)
    total_sum = float(np.sum(arr))
    arithmetic_mean = float(np.mean(arr))
    median_val = float(np.median(arr))

    # Mode calculation
    mode_res = sp_stats.mode(arr, keepdims=False)
    mode_val = float(mode_res.mode) if not np.isnan(mode_res.mode) else None

    # Min, Max, Range
    min_val = float(np.min(arr))
    max_val = float(np.max(arr))
    val_range = max_val - min_val

    # Dispersion: Variance, Std Dev, CV
    var_val = float(np.var(arr, ddof=1)) if n > 1 else 0.0
    std_val = float(np.std(arr, ddof=1)) if n > 1 else 0.0
    cv_val = float(std_val / arithmetic_mean) if arithmetic_mean != 0 else 0.0

    # Quartiles & IQR
    q1 = float(np.percentile(arr, 25))
    q3 = float(np.percentile(arr, 75))
    iqr = q3 - q1

    # Percentiles
    percentile_keys = [1, 5, 10, 25, 50, 75, 90, 95, 99]
    percentiles = {f"p{p}": float(np.percentile(arr, p)) for p in percentile_keys}

    # Shape: Skewness & Kurtosis
    skew_val = float(sp_stats.skew(arr)) if n > 2 else 0.0
    kurt_val = float(sp_stats.kurtosis(arr)) if n > 3 else 0.0

    # Geometric & Harmonic Means (valid only for strictly positive arrays)
    is_strictly_positive = np.all(arr > 0)
    geometric_mean = float(sp_stats.gmean(arr)) if is_strictly_positive and n > 0 else None
    harmonic_mean = float(sp_stats.hmean(arr)) if is_strictly_positive and n > 0 else None

    # 95% Confidence Interval for the mean
    if n > 1 and std_val > 0:
        sem = std_val / math.sqrt(n)
        ci_lower = float(arithmetic_mean - (1.96 * sem))
        ci_upper = float(arithmetic_mean + (1.96 * sem))
    else:
        ci_lower = arithmetic_mean
        ci_upper = arithmetic_mean

    # Outlier Detection Engine
    outlier_count = 0
    outlier_bounds: dict[str, float] = {}

    if outlier_strategy == "iqr":
        multiplier = float(outlier_threshold) if outlier_threshold else 1.5
        lower_bound = q1 - (multiplier * iqr)
        upper_bound = q3 + (multiplier * iqr)
        outlier_mask = (arr < lower_bound) | (arr > upper_bound)
        outlier_count = int(np.sum(outlier_mask))
        outlier_bounds = {"lower": float(lower_bound), "upper": float(upper_bound), "strategy": "IQR", "multiplier": multiplier}
    else:  # Z-score method
        z_threshold = float(outlier_threshold) if outlier_threshold else 3.0
        if std_val > 0:
            z_scores = np.abs((arr - arithmetic_mean) / std_val)
            outlier_mask = z_scores > z_threshold
            outlier_count = int(np.sum(outlier_mask))
        outlier_bounds = {
            "lower": float(arithmetic_mean - (z_threshold * std_val)),
            "upper": float(arithmetic_mean + (z_threshold * std_val)),
            "strategy": "Z-Score",
            "threshold": z_threshold
        }

    # Empirical histogram bins (Freedman-Diaconis or 10-bin default)
    bin_count = 12 if n > 50 else min(8, n)
    counts, bin_edges = np.histogram(arr, bins=bin_count)
    histogram = [
        {"binStart": float(bin_edges[i]), "binEnd": float(bin_edges[i+1]), "count": int(counts[i])}
        for i in range(len(counts))
    ]

    entropy_val = compute_shannon_entropy(clean)

    return {
        "count": n,
        "sum": total_sum,
        "mean": arithmetic_mean,
        "median": median_val,
        "mode": mode_val,
        "geometricMean": geometric_mean,
        "harmonicMean": harmonic_mean,
        "min": min_val,
        "max": max_val,
        "range": val_range,
        "variance": var_val,
        "standardDeviation": std_val,
        "coefficientOfVariation": cv_val,
        "q1": q1,
        "q3": q3,
        "iqr": iqr,
        "percentiles": percentiles,
        "skewness": skew_val,
        "kurtosis": kurt_val,
        "confidenceInterval95": {"lower": ci_lower, "upper": ci_upper},
        "outliers": {
            "count": outlier_count,
            "percentage": round((outlier_count / n * 100.0), 2),
            "parameters": outlier_bounds
        },
        "histogram": histogram,
        "entropy": entropy_val
    }


def compute_statistical_profiles(
    df: pd.DataFrame,
    schema: dict[str, dict[str, Any]],
    outlier_strategy: str = "iqr",
    outlier_threshold: float = 1.5
) -> dict[str, Any]:
    """
    Computes statistical profiles for all numeric measures in the dataset.
    """
    results: dict[str, Any] = {}
    for col_name, meta in schema.items():
        if meta.get("isMeasure", False) or pd.api.types.is_numeric_dtype(df[col_name].dtype):
            stats = compute_column_statistics(
                df[col_name],
                outlier_strategy=outlier_strategy,
                outlier_threshold=outlier_threshold
            )
            if stats:
                results[col_name] = stats

    return results
