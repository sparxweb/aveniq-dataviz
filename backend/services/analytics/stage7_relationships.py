"""
Stage 7: Relationship Discovery & Multivariable Modeling Engine
Computes Pearson & Spearman correlation matrices, covariance, Ordinary Least Squares (OLS) regressions,
R-squared determination, and feature importance rankings.
"""

from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from scipy import stats as sp_stats


def compute_regression_model(x_arr: np.ndarray, y_arr: np.ndarray) -> dict[str, Any] | None:
    """
    Fits an Ordinary Least Squares (OLS) linear model and computes slope, intercept, R2, and p-value.
    """
    if len(x_arr) < 5 or np.var(x_arr) == 0 or np.var(y_arr) == 0:
        return None

    try:
        slope, intercept, r_val, p_val, std_err = sp_stats.linregress(x_arr, y_arr)
        r_squared = float(r_val ** 2)

        return {
            "slope": float(slope),
            "intercept": float(intercept),
            "correlation": float(r_val),
            "rSquared": r_squared,
            "pValue": float(p_val),
            "standardError": float(std_err),
            "sampleSize": len(x_arr)
        }
    except Exception:
        return None


def discover_relationships(
    df: pd.DataFrame,
    schema: dict[str, dict[str, Any]]
) -> dict[str, Any]:
    """
    Discovers statistically verified bivariate and multivariate associations across numeric attributes.
    """
    numeric_cols = [c for c, m in schema.items() if m.get("isMeasure", False) or pd.api.types.is_numeric_dtype(df[c].dtype)]

    if len(numeric_cols) < 2:
        return {
            "numericColumnCount": len(numeric_cols),
            "message": "At least 2 numeric continuous variables are required for relationship discovery."
        }

    clean_num_df = df[numeric_cols].apply(pd.to_numeric, errors='coerce').dropna()
    n_samples = len(clean_num_df)

    if n_samples < 5:
        return {
            "numericColumnCount": len(numeric_cols),
            "sampleSize": n_samples,
            "message": "Insufficient non-null records for statistical regression modeling."
        }

    # 1. Pearson & Spearman Correlation Matrices
    pearson_df = clean_num_df.corr(method='pearson')
    spearman_df = clean_num_df.corr(method='spearman')
    cov_df = clean_num_df.cov()

    correlations: list[dict[str, Any]] = []
    regression_models: list[dict[str, Any]] = []

    for i in range(len(numeric_cols)):
        for j in range(i + 1, len(numeric_cols)):
            col_a = numeric_cols[i]
            col_b = numeric_cols[j]

            r_pearson = float(pearson_df.loc[col_a, col_b])
            r_spearman = float(spearman_df.loc[col_a, col_b])
            cov_val = float(cov_df.loc[col_a, col_b])

            if pd.notna(r_pearson):
                strength = "strong" if abs(r_pearson) >= 0.70 else "moderate" if abs(r_pearson) >= 0.40 else "weak"
                direction = "positive" if r_pearson > 0 else "inverse"

                correlations.append({
                    "variableA": col_a,
                    "variableB": col_b,
                    "pearsonR": round(r_pearson, 4),
                    "spearmanRho": round(r_spearman, 4),
                    "covariance": round(cov_val, 4),
                    "strength": strength,
                    "direction": direction,
                    "sampleSize": n_samples
                })

                # Fit regression for notable correlations
                if abs(r_pearson) >= 0.35:
                    x = clean_num_df[col_a].to_numpy(dtype=float)
                    y = clean_num_df[col_b].to_numpy(dtype=float)
                    reg = compute_regression_model(x, y)
                    if reg:
                        reg["independentVar"] = col_a
                        reg["dependentVar"] = col_b
                        reg["explanation"] = (
                            f"A unit change in '{col_a}' is associated with an expected {reg['slope']:.2f} shift in '{col_b}' "
                            f"(R² = {reg['rSquared']:.2f}, p = {reg['pValue']:.4f})."
                        )
                        regression_models.append(reg)

    # Sort correlations by absolute Pearson r
    correlations.sort(key=lambda item: abs(item["pearsonR"]), reverse=True)

    return {
        "sampleSize": n_samples,
        "pairwiseCorrelations": correlations,
        "regressionModels": regression_models
    }
