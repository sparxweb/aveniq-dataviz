from typing import Any

import pandas as pd


def recommend_charts(df: pd.DataFrame, stats: dict[str, Any], domain: str) -> list[dict[str, Any]]:
    """
    Intelligently inspects dataset schema and variance to recommend the most suitable
    enterprise chart types with clear rationale for each recommendation.
    """
    charts = []
    
    numerical_cols = [c["name"] for c in stats["columns"] if c["type"] == "number"]
    categorical_cols = [c["name"] for c in stats["columns"] if c["type"] in ["string", "geospatial"]]
    date_cols = [c["name"] for c in stats["columns"] if c["type"] == "date"]
    
    # Categories with moderate cardinality suitable for discrete visualizations
    low_cardinality_cats = [
        c for c in stats["columns"]
        if c["type"] in ["string", "geospatial"] and 1 < c.get("uniqueValues", 0) <= 20
    ]
    
    chart_id = 1
    
    # 1. Primary KPI Cards (for top numerical measures)
    for col in numerical_cols[:2]:
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "kpi",
            "title": f"Aggregate {col}",
            "xAxis": None,
            "yAxis": [col],
            "description": f"Executive summary metric displaying total aggregate volume and central tendency for '{col}'."
        })
        chart_id += 1

    # 2. Time Series: Line Chart & Cumulative Area Chart
    if date_cols and numerical_cols:
        primary_date = date_cols[0]
        primary_num = numerical_cols[0]
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "line",
            "title": f"{primary_num} Chronological Trend",
            "xAxis": primary_date,
            "yAxis": [primary_num],
            "description": f"Tracks trajectory, velocity, and periodic variations of '{primary_num}' across timeline '{primary_date}'."
        })
        chart_id += 1
        
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "area",
            "title": f"Cumulative Volume Trajectory of {primary_num}",
            "xAxis": primary_date,
            "yAxis": [primary_num],
            "description": f"Visualizes cumulative accumulation and magnitude of '{primary_num}' over time."
        })
        chart_id += 1

    # 3. Categorical Comparisons: Standard Bar, Horizontal Bar, Grouped/Stacked Bar
    if low_cardinality_cats and numerical_cols:
        cat_name = low_cardinality_cats[0]["name"]
        num_name = numerical_cols[0]
        
        # Standard Column/Bar Chart
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "bar",
            "title": f"{num_name} by {cat_name}",
            "xAxis": cat_name,
            "yAxis": [num_name],
            "description": f"Direct categorical performance benchmarking comparing '{num_name}' across discrete '{cat_name}' segments."
        })
        chart_id += 1

        # Horizontal Bar Chart (optimal for ranking)
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "horizontal-bar",
            "title": f"Ranked {num_name} per {cat_name}",
            "xAxis": cat_name,
            "yAxis": [num_name],
            "description": f"Horizontal rank-ordered comparison preventing label truncation across '{cat_name}' categories."
        })
        chart_id += 1
        
        # Grouped / Stacked Bar (if multiple metrics available)
        if len(numerical_cols) >= 2:
            second_num = numerical_cols[1]
            charts.append({
                "id": f"chart-{chart_id}",
                "type": "grouped-bar",
                "title": f"{num_name} vs {second_num} by {cat_name}",
                "xAxis": cat_name,
                "yAxis": [num_name, second_num],
                "description": f"Side-by-side multivariant comparison assessing '{num_name}' and '{second_num}' across '{cat_name}'."
            })
            chart_id += 1

            charts.append({
                "id": f"chart-{chart_id}",
                "type": "stacked-bar",
                "title": f"Combined Composition of {num_name} & {second_num}",
                "xAxis": cat_name,
                "yAxis": [num_name, second_num],
                "description": "Cumulative stacked breakdown reflecting total combined volume of both metrics."
            })
            chart_id += 1

    # 4. Proportions: Donut / Pie Chart (cardinality between 2 and 8)
    proportional_cats = [c for c in low_cardinality_cats if 2 <= c.get("uniqueValues", 0) <= 8]
    if proportional_cats and numerical_cols:
        prop_cat = proportional_cats[0]["name"]
        prop_num = numerical_cols[0]
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "donut",
            "title": f"{prop_num} Share by {prop_cat}",
            "xAxis": prop_cat,
            "yAxis": [prop_num],
            "description": f"Percentage contribution and part-to-whole distribution of '{prop_num}' across '{prop_cat}' segments."
        })
        chart_id += 1

    # 5. Correlation: Scatter Plot & Heatmap Matrix
    if len(numerical_cols) >= 2:
        num_x = numerical_cols[0]
        num_y = numerical_cols[1]
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "scatter",
            "title": f"Correlation: {num_x} vs {num_y}",
            "xAxis": num_x,
            "yAxis": [num_y],
            "description": f"Evaluates bivariate dispersion, regression slope, and outlier clustering between '{num_x}' and '{num_y}'."
        })
        chart_id += 1

        charts.append({
            "id": f"chart-{chart_id}",
            "type": "heatmap",
            "title": "Multivariate Correlation Matrix",
            "xAxis": num_x,
            "yAxis": [num_y],
            "description": "Cross-dimensional correlation heatmap indicating linear dependency coefficients between numerical features."
        })
        chart_id += 1

    # 6. Statistical Distribution: Histogram & Box Plot
    if numerical_cols:
        target_num = numerical_cols[0]
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "histogram",
            "title": f"Frequency Distribution of {target_num}",
            "xAxis": target_num,
            "yAxis": [target_num],
            "description": f"Binned frequency histogram showing kurtosis, skewness, and normal distribution curve of '{target_num}'."
        })
        chart_id += 1

        if low_cardinality_cats:
            charts.append({
                "id": f"chart-{chart_id}",
                "type": "box",
                "title": f"Quartile Spread of {target_num} by {low_cardinality_cats[0]['name']}",
                "xAxis": low_cardinality_cats[0]["name"],
                "yAxis": [target_num],
                "description": f"Displays medians, interquartile ranges (IQR), and outlier thresholds across '{low_cardinality_cats[0]['name']}'."
            })
            chart_id += 1

    # 7. Hierarchical / Treemap Breakdown
    if len(categorical_cols) >= 1 and numerical_cols:
        cat_tree = categorical_cols[0]
        num_tree = numerical_cols[0]
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "treemap",
            "title": f"Hierarchical Volume Map of {num_tree}",
            "xAxis": cat_tree,
            "yAxis": [num_tree],
            "description": f"Nested proportional area treemap highlighting dominant sub-segments for '{num_tree}'."
        })
        chart_id += 1

    # Fallback to Raw Table View if no valid dimensions
    if not charts:
        charts.append({
            "id": f"chart-{chart_id}",
            "type": "table",
            "title": "Raw Data View",
            "xAxis": None,
            "yAxis": None,
            "description": "Standard tabular spreadsheet rendering for unstructured dataset rows."
        })

    # Return top 12 curated recommendations
    return charts[:12]
