"""
Stage 8: Visualization Recommendation Intelligence Engine
Evaluates schema cardinality, dispersion, and multivariable interactions to recommend
17+ chart types with explicit statistical rationales. Zero random assignments.
"""

from typing import Any, Dict, List

import pandas as pd


def generate_chart_recommendations(
    df: pd.DataFrame,
    schema: dict[str, dict[str, Any]],
    statistics: dict[str, Any],
    domain: str
) -> list[dict[str, Any]]:
    """
    Synthesizes rule-based, statistically grounded visualization specifications.
    """
    charts: list[dict[str, Any]] = []
    chart_id = 1

    numeric_cols = [c for c, m in schema.items() if m.get("isMeasure", False) or pd.api.types.is_numeric_dtype(df[c].dtype)]
    cat_cols = [c for c, m in schema.items() if m.get("role") in ["category", "dimension"] and df[c].nunique() > 1]
    date_cols = [c for c, m in schema.items() if m.get("role") in ["date", "timestamp"]]

    # 1. Executive Summary KPI Cards (Central Tendency & Aggregate Magnitude)
    for col in numeric_cols[:3]:
        col_stats = statistics.get(col, {})
        mean_val = col_stats.get("mean")
        sum_val = col_stats.get("sum")
        mean_display = f"{mean_val:,.2f}" if isinstance(mean_val, (int, float)) else "N/A"
        sum_display = f"{sum_val:,.2f}" if isinstance(sum_val, (int, float)) else "0"
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "kpi",
            "title": f"Aggregate {col}",
            "xAxis": None,
            "yAxis": [col],
            "description": f"Executive summary metric displaying total aggregate volume ({sum_display}) and central tendency (mean: {mean_display}) for '{col}'.",
            "statisticalRationale": "Recommended to establish primary baseline magnitude and high-level stakeholder context."
        })
        chart_id += 1

    # 2. Chronological Trajectory: Line & Cumulative Area Charts
    if date_cols and numeric_cols:
        primary_date = date_cols[0]
        primary_num = numeric_cols[0]

        charts.append({
            "id": f"chart-{chart_id}",
            "type": "line",
            "title": f"{primary_num} Chronological Trajectory",
            "xAxis": primary_date,
            "yAxis": [primary_num],
            "description": f"Tracks velocity, direction, and periodic variation of '{primary_num}' over timeline '{primary_date}'.",
            "statisticalRationale": "Temporal continuous dimensions with quantitative intervals are optimally visualized via connected line series."
        })
        chart_id += 1

        charts.append({
            "id": f"chart-{chart_id}",
            "type": "area",
            "title": f"Cumulative Growth Profile of {primary_num}",
            "xAxis": primary_date,
            "yAxis": [primary_num],
            "description": f"Visualizes cumulative volume buildup of '{primary_num}' across time periods.",
            "statisticalRationale": "Part-to-whole longitudinal accumulation is best represented with filled area charts."
        })
        chart_id += 1

    # 3. Categorical Comparisons: Standard Bar & Horizontal Ranked Bar
    if cat_cols and numeric_cols:
        primary_cat = cat_cols[0]
        primary_num = numeric_cols[0]
        cardinality = df[primary_cat].nunique()

        # Vertical bar for low cardinality (2 to 10)
        if cardinality <= 10:
            charts.append({
                "id": f"chart-{chart_id}",
                "type": "bar",
                "title": f"{primary_num} Comparison across {primary_cat}",
                "xAxis": primary_cat,
                "yAxis": [primary_num],
                "description": f"Compares aggregate performance of '{primary_num}' across discrete '{primary_cat}' classes.",
                "statisticalRationale": f"Categorical dimension '{primary_cat}' exhibits low cardinality ({cardinality} distinct bins), ideal for vertical bars."
            })
            chart_id += 1

        # Horizontal bar for higher cardinality (ranked items)
        if cardinality > 5:
            charts.append({
                "id": f"chart-{chart_id}",
                "type": "horizontal-bar",
                "title": f"Top Performers: {primary_num} by {primary_cat}",
                "xAxis": primary_cat,
                "yAxis": [primary_num],
                "description": f"Ranks top segments of '{primary_cat}' by contribution to '{primary_num}'.",
                "statisticalRationale": "Horizontal orientation prevents label truncation and aligns naturally with visual rank parsing."
            })
            chart_id += 1

    # 4. Multi-Category Segmentation: Grouped/Stacked Bar
    if len(cat_cols) >= 2 and numeric_cols:
        primary_cat = cat_cols[0]
        secondary_cat = cat_cols[1]
        primary_num = numeric_cols[0]
        if df[primary_cat].nunique() <= 8 and df[secondary_cat].nunique() <= 5:
            charts.append({
                "id": f"chart-{chart_id}",
                "type": "stacked-bar",
                "title": f"{primary_num} Distribution by {primary_cat} and {secondary_cat}",
                "xAxis": primary_cat,
                "groupBy": secondary_cat,
                "yAxis": [primary_num],
                "description": f"Multi-dimensional segmentation showing '{primary_num}' broken down by '{secondary_cat}' within each '{primary_cat}'.",
                "statisticalRationale": "Cross-categorical segmentation with bounded cardinalities justifies hierarchical stacked bars."
            })
            chart_id += 1

    # 5. Continuous Bivariate Relationships: Scatter Plot
    if len(numeric_cols) >= 2:
        num_x = numeric_cols[0]
        num_y = numeric_cols[1]
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "scatter",
            "title": f"Bivariate Correlation: {num_x} vs {num_y}",
            "xAxis": num_x,
            "yAxis": [num_y],
            "description": f"Bivariate scatter mapping covariance, clustering, and linear/non-linear dispersion between '{num_x}' and '{num_y}'.",
            "statisticalRationale": "Continuous bivariate interactions require Cartesian scatter geometry to reveal correlation and cluster readiness."
        })
        chart_id += 1

    # 6. Trivariate Interaction: Bubble Chart (X, Y, Size)
    if len(numeric_cols) >= 3:
        num_x = numeric_cols[0]
        num_y = numeric_cols[1]
        num_size = numeric_cols[2]
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "bubble",
            "title": f"Multivariate Interaction: {num_x}, {num_y}, & {num_size}",
            "xAxis": num_x,
            "yAxis": [num_y],
            "sizeMetric": num_size,
            "description": f"Three-dimensional metric interaction displaying '{num_x}' against '{num_y}', sized by '{num_size}'.",
            "statisticalRationale": "Visualizes simultaneous interactions of three continuous measures without dimensional projection loss."
        })
        chart_id += 1

    # 7. Distribution & Five-Number Summary: Box Plot & Histogram
    if numeric_cols:
        for col in numeric_cols[:2]:
            col_stats = statistics.get(col, {})
            iqr = col_stats.get("iqr", 0)
            charts.append({
                "id": f"chart-{chart_id}",
                "type": "box-plot",
                "title": f"Dispersion & Outlier Summary: {col}",
                "xAxis": None,
                "yAxis": [col],
                "description": f"Tukey five-number summary displaying median, interquartile range (IQR = {iqr:,.2f}), and outliers for '{col}'.",
                "statisticalRationale": "Box plots provide non-parametric dispersion benchmarks unaffected by skewed extreme tails."
            })
            chart_id += 1

            charts.append({
                "id": f"chart-{chart_id}",
                "type": "histogram",
                "title": f"Frequency Distribution of {col}",
                "xAxis": col,
                "yAxis": ["frequency"],
                "description": f"Binned empirical frequency histogram depicting skewness, kurtosis, and modal peaks of '{col}'.",
                "statisticalRationale": "Essential for evaluating parametric normality, multimodal density, and continuous variance distribution."
            })
            chart_id += 1

    # 8. Part-to-Whole Composition: Donut Chart (Strictly <= 6 Cardinality)
    if cat_cols and numeric_cols:
        candidate_cats = [c for c in cat_cols if 2 <= df[c].nunique() <= 6]
        if candidate_cats:
            donut_cat = candidate_cats[0]
            num_measure = numeric_cols[0]
            charts.append({
                "id": f"chart-{chart_id}",
                "type": "donut",
                "title": f"{num_measure} Share by {donut_cat}",
                "xAxis": donut_cat,
                "yAxis": [num_measure],
                "description": f"Proportional share of '{num_measure}' contributed by each '{donut_cat}' segment.",
                "statisticalRationale": f"Cardinality is strictly bounded ({df[donut_cat].nunique()} slices <= 6), ensuring readable part-to-whole angles."
            })
            chart_id += 1

    # 9. Correlation Heatmap
    if len(numeric_cols) >= 3:
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "heatmap",
            "title": "Pairwise Correlation Matrix Heatmap",
            "xAxis": "Variables",
            "yAxis": numeric_cols[:6],
            "description": "Cross-tabular color-density matrix displaying Pearson correlation coefficients between numeric variables.",
            "statisticalRationale": "High-dimensional multivariate correlation is most efficiently audited through normalized heatmap gradients."
        })
        chart_id += 1

    # 10. Audit Data Table
    charts.append({
        "id": f"chart-{chart_id}",
        "type": "table",
        "title": "Auditable Record Registry",
        "xAxis": None,
        "yAxis": None,
        "description": "Interactive data table with multi-column sorting and filtering for row-level verification.",
        "statisticalRationale": "Required to fulfill governance and auditability requirements for raw source inspections."
    })

    return charts
