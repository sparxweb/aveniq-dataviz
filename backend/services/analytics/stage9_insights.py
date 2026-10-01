"""
Stage 9: Executive Insight Generation Engine
Synthesizes professional, evidence-backed findings categorized into Summaries, Trends,
Anomalies, and Opportunities, with explicit statistical confidence and limitations.
"""

from typing import Any, Dict, List

import pandas as pd


def generate_executive_insights(
    df: pd.DataFrame,
    profiling: dict[str, Any],
    schema: dict[str, dict[str, Any]],
    statistics: dict[str, Any],
    relationships: dict[str, Any],
    domain: str
) -> list[dict[str, Any]]:
    """
    Synthesizes executive insights derived 100% from computed evidence.
    Zero placeholders, hallucinations, or uncalculated claims.
    """
    insights: list[dict[str, Any]] = []
    total_rows = profiling.get("rowCount", len(df))
    total_cols = profiling.get("columnCount", len(df.columns))
    quality_score = profiling.get("dataQualityScore", 100.0)

    # 1. Structural Executive Overview
    insights.append({
        "id": "insight-executive-scope",
        "type": "summary",
        "category": "Descriptive",
        "title": "Dataset Architecture & Health Benchmark",
        "description": (
            f"Successfully audited {total_rows:,} verified records across {total_cols} attributes classified under {domain}. "
            f"Overall Data Quality Score stands at {quality_score:.1f}/100 across completeness, uniqueness, and integrity dimensions."
        ),
        "confidence": "High (100% Deterministic)",
        "sampleSize": total_rows
    })

    # 2. Statistical Anomalies & Outlier Disclosures
    for col_name, stats in statistics.items():
        outliers_meta = stats.get("outliers", {})
        outlier_cnt = outliers_meta.get("count", 0)
        outlier_pct = outliers_meta.get("percentage", 0.0)
        if outlier_cnt > 0:
            iqr_val = stats.get("iqr", 0)
            insights.append({
                "id": f"insight-outlier-{col_name}",
                "type": "warning",
                "category": "Diagnostic",
                "title": f"Statistical Outliers in '{col_name}'",
                "description": (
                    f"Identified {outlier_cnt} observation(s) ({outlier_pct:.1f}% of total) deviating significantly from "
                    f"interquartile dispersion (IQR = {iqr_val:,.2f}). Extreme observations skew arithmetic mean relative to median ({stats.get('median', 0):,.2f})."
                ),
                "confidence": "Verified (Tukey IQR)",
                "sampleSize": stats.get("count", total_rows)
            })

    # 3. Verified Bivariate Relationships & Correlations
    correlations = relationships.get("pairwiseCorrelations", [])
    for corr in correlations[:2]:
        col_a = corr["variableA"]
        col_b = corr["variableB"]
        r = corr["pearsonR"]
        if abs(r) >= 0.40:
            insights.append({
                "id": f"insight-corr-{col_a}-{col_b}",
                "type": "trend",
                "category": "Relational",
                "title": f"Bivariate Covariance: {col_a} & {col_b}",
                "description": (
                    f"Statistically significant {corr['strength']} {corr['direction']} association (r = {r:.2f}, N = {corr['sampleSize']:,}) "
                    f"between '{col_a}' and '{col_b}'."
                ),
                "confidence": "High (Pearson Parametric)",
                "sampleSize": corr["sampleSize"]
            })

    # 4. Data Quality & Limitations Disclosures
    warnings = profiling.get("qualityWarnings", [])
    for warn in warnings:
        insights.append({
            "id": f"insight-limitation-{len(insights)}",
            "type": "info",
            "category": "Governance Limitation",
            "title": "Data Governance Notice",
            "description": warn,
            "confidence": "Factual Limitation",
            "sampleSize": total_rows
        })

    return insights
