from typing import Any

import pandas as pd


def _safe_float(val: Any, default: float = 0.0) -> float:
    """Safely cast numeric scalars to float, handling pandas NA/NaN and type unions."""
    try:
        if val is None or pd.isna(val):
            return default
        return float(val)
    except (ValueError, TypeError):
        return default


def map_dtype(series: pd.Series) -> str:
    """Classifies column data type with semantic granularity."""
    name_lower = str(series.name).lower()
    
    # Check for identifier
    if (
        name_lower in ("id", "code", "uuid", "key") or
        name_lower.endswith(("_id", "id"))
    ):
        return "identifier"

    # Check for geospatial
    if any(geo in name_lower for geo in ["country", "state", "city", "region", "zip", "postal", "lat", "long", "territory"]):
        return "geospatial"

    if pd.api.types.is_numeric_dtype(series.dtype):
        if pd.api.types.is_bool_dtype(series.dtype):
            return "boolean"
        return "number"
    elif pd.api.types.is_datetime64_any_dtype(series.dtype):
        return "date"
    else:
        # Check string length for textual vs categorical
        valid = series.dropna()
        if not valid.empty:
            sample = valid.astype(str).head(50)
            avg_len = sample.str.len().mean()
            if avg_len > 40:
                return "textual"
        return "string"


def profile_data(df: pd.DataFrame) -> dict[str, Any]:
    """
    Computes mathematical profiling metrics across all columns.
    100% computed from real data with zero mock placeholders.
    """
    total_rows = len(df)
    stats = {
        "rowCount": total_rows,
        "columnCount": len(df.columns),
        "columns": []
    }
    
    for col in df.columns:
        series = df[col]
        dtype_str = map_dtype(series)
        
        missing = int(series.isna().sum())
        missing_pct = round((missing / total_rows * 100), 2) if total_rows > 0 else 0.0
        unique = int(series.nunique(dropna=True))
        
        col_stats: dict[str, Any] = {
            "name": str(col),
            "type": dtype_str,
            "missingValues": missing,
            "missingPercentage": missing_pct,
            "uniqueValues": unique,
        }
        
        valid_series = series.dropna()
        if len(valid_series) == 0:
            stats["columns"].append(col_stats)
            continue

        # Mode calculation
        try:
            mode_val = valid_series.mode()
            if not mode_val.empty:
                val = mode_val.iloc[0]
                if hasattr(val, 'item'):
                    val = val.item()
                elif isinstance(val, (pd.Timestamp, pd.Timedelta)):
                    val = val.isoformat()
                elif pd.isna(val):
                    val = None
                col_stats["mode"] = val
        except Exception:
            pass

        # Numerical Profiling
        if dtype_str == "number":
            numeric_valid = pd.to_numeric(valid_series, errors='coerce').dropna()
            if not numeric_valid.empty:
                col_stats["min"] = _safe_float(numeric_valid.min())
                col_stats["max"] = _safe_float(numeric_valid.max())
                col_stats["mean"] = _safe_float(numeric_valid.mean())
                col_stats["median"] = _safe_float(numeric_valid.median())
                col_stats["sum"] = _safe_float(numeric_valid.sum())
                col_stats["stdDev"] = _safe_float(numeric_valid.std()) if len(numeric_valid) > 1 else 0.0
                col_stats["variance"] = _safe_float(numeric_valid.var()) if len(numeric_valid) > 1 else 0.0
                
                skew_val = numeric_valid.skew() if len(numeric_valid) > 2 else 0.0
                col_stats["skewness"] = _safe_float(skew_val, 0.0)
                
                kurt_val = numeric_valid.kurtosis() if len(numeric_valid) > 3 else 0.0
                col_stats["kurtosis"] = _safe_float(kurt_val, 0.0)
                
                col_stats["zeroCount"] = int((numeric_valid == 0).sum())
                col_stats["negativeCount"] = int((numeric_valid < 0).sum())

                q1 = _safe_float(numeric_valid.quantile(0.25))
                q3 = _safe_float(numeric_valid.quantile(0.75))
                iqr = q3 - q1
                col_stats["q1"] = q1
                col_stats["q3"] = q3
                col_stats["iqr"] = iqr
                
                # Outlier detection via IQR
                lower_bound = q1 - 1.5 * iqr
                upper_bound = q3 + 1.5 * iqr
                outliers = numeric_valid[(numeric_valid < lower_bound) | (numeric_valid > upper_bound)]
                col_stats["outlierCount"] = len(outliers)

        # Datetime Profiling
        elif dtype_str == "date":
            try:
                date_valid = pd.to_datetime(valid_series, errors='coerce').dropna()
                if not date_valid.empty:
                    min_date = date_valid.min()
                    max_date = date_valid.max()
                    col_stats["minDate"] = min_date.isoformat()
                    col_stats["maxDate"] = max_date.isoformat()
                    col_stats["timespanDays"] = (max_date - min_date).days
            except Exception:
                pass

        # Categorical / String Profiling
        if dtype_str in ["string", "geospatial", "boolean", "identifier"]:
            if unique <= 25:
                val_counts = valid_series.value_counts().head(10).to_dict()
                col_stats["categories"] = {str(k): int(v) for k, v in val_counts.items()}
                
        stats["columns"].append(col_stats)
        
    return stats
