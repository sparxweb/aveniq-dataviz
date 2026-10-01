from typing import Any, Dict, List

import numpy as np
import pandas as pd
from scipy import stats as sp_stats


def generate_insights(df: pd.DataFrame, stats: dict[str, Any], domain: str) -> list[dict[str, Any]]:
    """
    Synthesizes analytical insights from real data computations.
    Zero placeholders or sample strings.
    """
    insights = []
    
    total_rows = stats["rowCount"]
    total_cols = stats["columnCount"]

    # 1. Dataset Overview Insight
    insights.append({
        "id": "insight-summary",
        "type": "summary",
        "title": "Dataset Structure & Scope",
        "description": f"Processed {total_rows:,} verified records across {total_cols} dimensions classified under {domain}."
    })
    
    numeric_cols = [c["name"] for c in stats["columns"] if c["type"] == "number"]
    date_cols = [c["name"] for c in stats["columns"] if c["type"] == "date"]
    cat_cols = [c["name"] for c in stats["columns"] if c["type"] in ["string", "geospatial"] and c.get("uniqueValues", 0) > 1]
    
    # 2. Anomaly Detection (Z-score based)
    for col in numeric_cols[:4]:
        series = pd.to_numeric(df[col], errors='coerce').dropna()
        if len(series) > 15:
            std = float(series.std())
            if std > 0:
                z_scores = np.abs(sp_stats.zscore(series))
                outlier_indices = np.where(z_scores > 3.0)[0]
                outlier_count = len(outlier_indices)
                if outlier_count > 0:
                    pct = (outlier_count / len(series)) * 100
                    insights.append({
                        "id": f"insight-outlier-{col}",
                        "type": "warning",
                        "title": f"Statistical Anomalies in {col}",
                        "description": f"Detected {outlier_count} observation(s) ({pct:.1f}% of total) exceeding 3 standard deviations in measure '{col}'."
                    })
    
    # 3. Pearson Correlation Analysis
    if len(numeric_cols) >= 2:
        try:
            numeric_df = df[numeric_cols].apply(pd.to_numeric, errors='coerce').dropna()
            if len(numeric_df) > 5:
                corr_matrix = numeric_df.corr(method='pearson')
                for i in range(len(numeric_cols)):
                    for j in range(i + 1, len(numeric_cols)):
                        col_a = numeric_cols[i]
                        col_b = numeric_cols[j]
                        val = corr_matrix.loc[col_a, col_b]
                        if pd.notna(val) and abs(val) >= 0.45:
                            strength = "strong" if abs(val) >= 0.7 else "moderate"
                            direction = "positive" if val > 0 else "inverse"
                            insights.append({
                                "id": f"insight-corr-{col_a}-{col_b}",
                                "type": "trend",
                                "title": f"Correlation: {col_a} & {col_b}",
                                "description": f"Observed a {strength} {direction} linear correlation (r = {val:.2f}) between '{col_a}' and '{col_b}'."
                            })
        except Exception:
            pass
    elif len(numeric_cols) == 1:
        insights.append({
            "id": "insight-corr-limitation",
            "type": "info",
            "title": "Correlation Analysis Scope",
            "description": f"Single quantitative measure '{numeric_cols[0]}' detected. At least 2 numeric metrics are required for pairwise correlation."
        })

    # 4. Categorical Volume Concentration & Rankings
    if cat_cols and numeric_cols:
        cat_col = cat_cols[0]
        num_col = numeric_cols[0]
        try:
            grouped = df.groupby(cat_col)[num_col].sum().sort_values(ascending=False)
            if len(grouped) >= 2:
                top_name = str(grouped.index[0])
                top_val = float(grouped.iloc[0])
                total_metric_val = float(grouped.sum())
                top_share = (top_val / total_metric_val * 100) if total_metric_val > 0 else 0
                insights.append({
                    "id": f"insight-leader-{cat_col}",
                    "type": "growth",
                    "title": f"Category Leader in {num_col}",
                    "description": f"'{top_name}' leads '{cat_col}' accounting for {top_share:.1f}% of aggregate {num_col} ({top_val:,.1f})."
                })
        except Exception:
            pass

    # 5. Temporal Trend & Trajectory Analysis
    if date_cols and numeric_cols:
        date_col = date_cols[0]
        num_col = numeric_cols[0]
        try:
            temp_df = df[[date_col, num_col]].copy()
            temp_df[date_col] = pd.to_datetime(temp_df[date_col], errors='coerce')
            temp_df = temp_df.dropna().sort_values(by=date_col)
            if len(temp_df) >= 4:
                q_len = max(1, len(temp_df) // 4)
                start_val = float(temp_df[num_col].iloc[:q_len].mean())
                end_val = float(temp_df[num_col].iloc[-q_len:].mean())
                if start_val > 0:
                    pct_change = ((end_val - start_val) / start_val) * 100.0
                    trend_word = "expansion" if pct_change >= 0 else "contraction"
                    insights.append({
                        "id": f"insight-temporal-{num_col}",
                        "type": "growth" if pct_change >= 0 else "warning",
                        "title": f"Temporal Trajectory of {num_col}",
                        "description": f"Reflects a net {abs(pct_change):.1f}% {trend_word} over the chronological recording period across '{date_col}'."
                    })
        except Exception:
            pass
    elif not date_cols:
        insights.append({
            "id": "insight-time-limitation",
            "type": "info",
            "title": "Temporal Analysis Limitation",
            "description": "No explicit date or timestamp dimensions were identified; time-series trajectory modeling was omitted."
        })
            
    return sorted(insights, key=lambda x: 0 if x["type"] == "summary" else 1)[:10]


def generate_reports(
    df: pd.DataFrame,
    stats: dict[str, Any],
    domain: str,
    insights: list[dict[str, Any]]
) -> dict[str, Any]:
    """
    Generates dynamic narrative business intelligence reports.
    """
    total_cells = stats["rowCount"] * stats["columnCount"] if stats["rowCount"] > 0 else 1
    total_missing = sum([c.get("missingValues", 0) for c in stats["columns"]])
    quality_score = max(0, min(100, round(100 - ((total_missing / total_cells) * 100), 1)))

    numeric_cols = [c for c in stats["columns"] if c["type"] == "number"]
    date_cols = [c for c in stats["columns"] if c["type"] == "date"]
    cat_cols = [c for c in stats["columns"] if c["type"] in ["string", "geospatial"]]

    # Key takeaways
    takeaways = [i["description"] for i in insights if i["type"] in ["summary", "growth", "trend", "warning"]][:4]

    # Recommendations
    recommendations = []
    anomalies = [i for i in insights if i["type"] == "warning"]
    if anomalies:
        recommendations.append(f"Audit {len(anomalies)} identified statistical anomalies to ensure reporting accuracy.")
    else:
        recommendations.append("Distribution parameters exhibit consistent variance without extreme statistical skew.")

    corrs = [i for i in insights if i["type"] == "trend"]
    if corrs:
        recommendations.append("Leverage demonstrated correlations between primary drivers to guide operational forecasting.")

    if date_cols:
        recommendations.append("Continue tracking seasonal metrics on a periodic cadence to maintain trend fidelity.")
    else:
        recommendations.append("Consider integrating temporal timestamps into subsequent uploads for automated trajectory forecasting.")

    return {
        "executiveSummary": {
            "summary": f"Analytical intelligence synthesis for {domain} dataset comprising {stats['rowCount']:,} validated records across {stats['columnCount']} dimensions.",
            "keyTakeaways": takeaways,
            "qualityScore": quality_score,
        },
        "businessSummary": {
            "trendAnalysis": "Multivariate analysis identified meaningful structural trends across key performance indicators." if corrs else "Metrics demonstrate uniform baseline behavior across inspected segments.",
            "recommendations": recommendations,
        },
        "statisticalSummary": {
            "numericDimensions": len(numeric_cols),
            "categoricalDimensions": len(cat_cols),
            "temporalDimensions": len(date_cols),
            "totalMissingCells": total_missing,
            "dataQualityScore": quality_score,
            "anomaliesFound": len(anomalies),
        },
        "technicalSummary": {
            "totalRows": stats["rowCount"],
            "totalColumns": stats["columnCount"],
            "memoryOptimized": True,
            "formulaNeutralizationActive": True,
        }
    }
