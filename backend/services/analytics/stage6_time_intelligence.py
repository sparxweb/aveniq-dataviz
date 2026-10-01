"""
Stage 6: Time Intelligence & Temporal Decomposition Engine
Processes chronological trends, multi-period aggregations, rolling averages, YoY/MoM growth,
CAGR, and seasonal anomaly detection.
"""

from typing import Any, Dict, Optional

import numpy as np
import pandas as pd


def compute_cagr(start_val: float, end_val: float, num_years: float) -> float | None:
    """Calculates Compound Annual Growth Rate."""
    if start_val <= 0 or end_val <= 0 or num_years <= 0:
        return None
    try:
        return float(((end_val / start_val) ** (1.0 / num_years)) - 1.0) * 100.0
    except Exception:
        return None


def analyze_time_series(
    df: pd.DataFrame,
    date_col: str,
    metric_col: str
) -> dict[str, Any] | None:
    """
    Analyzes temporal trends, rolling averages, and growth trajectories.
    """
    sub_df = df[[date_col, metric_col]].copy()
    sub_df[date_col] = pd.to_datetime(sub_df[date_col], errors='coerce')
    sub_df[metric_col] = pd.to_numeric(sub_df[metric_col], errors='coerce')
    sub_df.dropna(inplace=True)

    if len(sub_df) < 5:
        return None

    sub_df.sort_values(by=date_col, inplace=True)
    min_date = sub_df[date_col].min()
    max_date = sub_df[date_col].max()
    timespan_days = (max_date - min_date).days

    # Determine optimal aggregation frequency
    if timespan_days > 730:
        freq = "QE"  # Quarterly
        freq_label = "Quarterly"
    elif timespan_days > 60:
        freq = "ME"  # Monthly
        freq_label = "Monthly"
    else:
        freq = "D"   # Daily
        freq_label = "Daily"

    try:
        ts_df = sub_df.set_index(date_col).resample(freq)[metric_col].sum().reset_index()
    except Exception:
        return None

    if len(ts_df) < 3:
        return None

    # Growth calculations
    ts_df["mom_growth_pct"] = ts_df[metric_col].pct_change() * 100.0
    ts_df["cumulative_sum"] = ts_df[metric_col].cumsum()
    ts_df["sma_3"] = ts_df[metric_col].rolling(window=3, min_periods=1).mean()
    ts_df["ema_3"] = ts_df[metric_col].ewm(span=3, adjust=False).mean()

    # CAGR calculation if timespan spans >= 1 year
    cagr_val = None
    if timespan_days >= 365:
        first_val = ts_df[metric_col].iloc[0]
        last_val = ts_df[metric_col].iloc[-1]
        years = timespan_days / 365.25
        cagr_val = compute_cagr(first_val, last_val, years)

    # Trend line slope (linear regression over index)
    x = np.arange(len(ts_df))
    y = ts_df[metric_col].to_numpy()
    if len(x) > 1 and np.var(x) > 0:
        slope, _ = np.polyfit(x, y, 1)
        direction = "upward" if slope > 0 else "downward" if slope < 0 else "flat"
    else:
        slope, direction = 0.0, "flat"

    timeline_records = []
    for _, row in ts_df.iterrows():
        dt_val = row[date_col]
        timeline_records.append({
            "period": dt_val.strftime("%Y-%m-%d") if hasattr(dt_val, "strftime") else str(dt_val),
            "actual": float(row[metric_col]),
            "cumulative": float(row["cumulative_sum"]),
            "sma": float(row["sma_3"]) if pd.notna(row["sma_3"]) else None,
            "ema": float(row["ema_3"]) if pd.notna(row["ema_3"]) else None,
            "growthPct": round(float(row["mom_growth_pct"]), 2) if pd.notna(row["mom_growth_pct"]) else None
        })

    return {
        "dateColumn": date_col,
        "metricColumn": metric_col,
        "timespanDays": timespan_days,
        "frequency": freq_label,
        "trajectoryDirection": direction,
        "trajectorySlope": round(float(slope), 4),
        "cagr": round(cagr_val, 2) if cagr_val is not None else None,
        "dataPoints": timeline_records
    }


def compute_time_intelligence(
    df: pd.DataFrame,
    schema: dict[str, dict[str, Any]]
) -> dict[str, Any] | None:
    """
    Orchestrates chronological decomposition for the primary date and measure.
    Returns None if no valid temporal columns exist.
    """
    date_cols = [c for c, m in schema.items() if m.get("role") in ["date", "timestamp"]]
    numeric_cols = [c for c, m in schema.items() if m.get("isMeasure", False) or pd.api.types.is_numeric_dtype(df[c].dtype)]

    if not date_cols or not numeric_cols:
        return None

    primary_date = date_cols[0]
    primary_metric = numeric_cols[0]

    return analyze_time_series(df, primary_date, primary_metric)
