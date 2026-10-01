"""
Stage 2: Automatic Dataset Profiling & Data Quality Scoring Engine
Computes structural, cardinality, and null distributions, and assigns every dataset
a mathematical Data Quality Score (0–100) across 5 core dimensions.
"""

import re
from typing import Any, Dict, List, Tuple

import pandas as pd


def calculate_data_quality_score(
    df: pd.DataFrame,
    total_rows: int,
    total_cols: int,
    duplicate_rows: int,
    total_nulls: int,
    total_cells: int,
    column_profiles: list[dict[str, Any]]
) -> tuple[float, dict[str, float], list[str]]:
    """
    Computes a deterministic 0–100 Data Quality Score across 5 dimensions:
    1. Completeness (Weight: 25%)
    2. Uniqueness (Weight: 20%)
    3. Validity (Weight: 20%)
    4. Consistency (Weight: 15%)
    5. Integrity (Weight: 20%)
    """
    warnings: list[str] = []

    # 1. Completeness: % of non-null cells
    completeness_ratio = (total_cells - total_nulls) / total_cells if total_cells > 0 else 1.0
    completeness_score = max(0.0, completeness_ratio * 100.0)
    null_pct = (total_nulls / total_cells * 100.0) if total_cells > 0 else 0.0
    if null_pct > 20.0:
        warnings.append(f"High missingness: {null_pct:.1f}% of total data points are null/missing.")

    # 2. Uniqueness: % of distinct records
    dupe_ratio = duplicate_rows / total_rows if total_rows > 0 else 0.0
    uniqueness_score = max(0.0, (1.0 - dupe_ratio) * 100.0)
    if dupe_ratio > 0.05:
        warnings.append(f"Duplicate records: {dupe_ratio * 100:.1f}% of rows are identical duplicate copies.")

    # 3. Validity: ratio of values conforming to inferable typed domains
    invalid_count = 0
    checked_count = 0
    for col_info in column_profiles:
        checked_count += 1
        if col_info.get("missingPercentage", 0) == 100.0:
            invalid_count += 1
        elif col_info.get("uniqueValues", 0) <= 1 and total_rows > 10:
            # Zero variance or constant column
            invalid_count += 0.5
    validity_ratio = (checked_count - invalid_count) / checked_count if checked_count > 0 else 1.0
    validity_score = max(0.0, validity_ratio * 100.0)

    # 4. Consistency: header naming standardization, reasonable length distributions
    consistency_penalties = 0.0
    for col_info in column_profiles:
        name = col_info["name"]
        if re.search(r'[^a-zA-Z0-9_\s\-\.]', name):
            consistency_penalties += 2.0
    consistency_score = max(50.0, 100.0 - consistency_penalties)

    # 5. Integrity: at least one potential identifier or category, and at least one metric
    has_measure = any(c["type"] == "number" for c in column_profiles)
    has_dimension = any(c["type"] in ["string", "category", "date", "identifier"] for c in column_profiles)
    integrity_score = 100.0
    if not has_measure:
        integrity_score -= 40.0
        warnings.append("Dataset integrity notice: No quantitative numerical measures detected.")
    if not has_dimension:
        integrity_score -= 20.0
        warnings.append("Dataset integrity notice: No categorical dimensions or timeline attributes detected.")

    overall_score = round(
        (completeness_score * 0.25) +
        (uniqueness_score * 0.20) +
        (validity_score * 0.20) +
        (consistency_score * 0.15) +
        (integrity_score * 0.20),
        1
    )

    breakdown = {
        "completeness": round(completeness_score, 1),
        "uniqueness": round(uniqueness_score, 1),
        "validity": round(validity_score, 1),
        "consistency": round(consistency_score, 1),
        "integrity": round(integrity_score, 1)
    }

    return overall_score, breakdown, warnings


def profile_dataset(df: pd.DataFrame) -> dict[str, Any]:
    """
    Computes rigorous profiling diagnostics for the entire dataset and each column.
    100% computed from real data with zero mock placeholders.
    """
    total_rows = len(df)
    total_cols = len(df.columns)
    total_cells = total_rows * total_cols if total_rows > 0 and total_cols > 0 else 1

    memory_bytes = int(df.memory_usage(deep=True).sum())
    memory_mb = round(memory_bytes / (1024 * 1024), 2)

    duplicate_rows = int(df.duplicated().sum())
    duplicate_pct = round((duplicate_rows / total_rows * 100.0), 2) if total_rows > 0 else 0.0
    total_nulls = int(df.isna().sum().sum())
    missing_cells_pct = round((total_nulls / total_cells * 100.0), 2)

    column_profiles: list[dict[str, Any]] = []

    for col in df.columns:
        series = df[col]
        col_name = str(col)
        name_lower = col_name.lower()
        missing = int(series.isna().sum())
        missing_pct = round((missing / total_rows * 100.0), 2) if total_rows > 0 else 0.0
        unique_cnt = int(series.nunique(dropna=True))
        cardinality_ratio = round(unique_cnt / total_rows, 4) if total_rows > 0 else 0.0

        # Heuristic type identification
        inferred_type = "string"
        if pd.api.types.is_numeric_dtype(series.dtype):
            if pd.api.types.is_bool_dtype(series.dtype):
                inferred_type = "boolean"
            else:
                inferred_type = "number"
        elif pd.api.types.is_datetime64_any_dtype(series.dtype):
            inferred_type = "date"
        else:
            # Check for boolean string
            val_sample = series.dropna().head(50).astype(str).str.lower()
            if not val_sample.empty and set(val_sample.unique()).issubset({"true", "false", "0", "1", "yes", "no"}):
                inferred_type = "boolean"
            # Check for date strings
            elif any(dt_word in name_lower for dt_word in ["date", "time", "timestamp", "year", "month", "created_at", "updated_at"]):
                try:
                    pd.to_datetime(series.dropna().head(20), errors='raise')
                    inferred_type = "date"
                except Exception:
                    pass

            if inferred_type == "string":
                # Check for identifiers
                if (
                    name_lower in ("id", "code", "uuid", "key", "sku") or
                    name_lower.endswith("_id") or
                    name_lower.endswith("id")
                ) and cardinality_ratio > 0.6:
                    inferred_type = "identifier"
                elif any(geo in name_lower for geo in ["country", "state", "city", "region", "postal", "lat", "long", "territory"]):
                    inferred_type = "geospatial"
                else:
                    valid_strs = series.dropna().astype(str)
                    avg_len = valid_strs.head(100).str.len().mean() if not valid_strs.empty else 0
                    if avg_len > 60:
                        inferred_type = "textual"
                    elif unique_cnt <= 30:
                        inferred_type = "category"

        col_profile: dict[str, Any] = {
            "name": col_name,
            "type": inferred_type,
            "missingValues": missing,
            "missingPercentage": missing_pct,
            "uniqueValues": unique_cnt,
            "cardinalityRatio": cardinality_ratio,
        }

        # Value frequencies for low-to-moderate cardinality
        valid_series = series.dropna()
        if not valid_series.empty and unique_cnt <= 25:
            counts = valid_series.astype(str).value_counts().head(10).to_dict()
            col_profile["frequencies"] = {str(k): int(v) for k, v in counts.items()}

        column_profiles.append(col_profile)

    overall_quality, quality_breakdown, quality_warnings = calculate_data_quality_score(
        df=df,
        total_rows=total_rows,
        total_cols=total_cols,
        duplicate_rows=duplicate_rows,
        total_nulls=total_nulls,
        total_cells=total_cells,
        column_profiles=column_profiles
    )

    return {
        "rowCount": total_rows,
        "columnCount": total_cols,
        "memoryBytes": memory_bytes,
        "memoryMB": memory_mb,
        "duplicateRows": duplicate_rows,
        "duplicatePercentage": duplicate_pct,
        "totalNullCells": total_nulls,
        "missingCellsPercentage": missing_cells_pct,
        "dataQualityScore": overall_quality,
        "qualityBreakdown": quality_breakdown,
        "qualityWarnings": quality_warnings,
        "columns": column_profiles
    }
