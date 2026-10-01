"""
Stage 5: Dynamic Business Intelligence & Domain KPI Engine
Computes domain-aware metrics without rigid templates: Sales (Pareto, ABC, AOV),
HR (headcount, tenure, compensation), Finance (margin, budget, variance), and General BI.
"""

from typing import Any, Dict, List

import pandas as pd


def compute_pareto_abc(
    df: pd.DataFrame,
    dimension_col: str,
    measure_col: str
) -> dict[str, Any]:
    """
    Computes Pareto 80/20 distribution and ABC classification for a dimension by a measure.
    """
    grouped = df.groupby(dimension_col)[measure_col].sum().reset_index()
    grouped = grouped[grouped[measure_col] > 0].sort_values(by=measure_col, ascending=False)
    
    total_val = grouped[measure_col].sum()
    if total_val == 0 or len(grouped) == 0:
        return {"paretoConcentration": 0.0, "abcCounts": {"A": 0, "B": 0, "C": 0}}

    grouped["cumulative"] = grouped[measure_col].cumsum()
    grouped["cum_pct"] = grouped["cumulative"] / total_val

    # Top 20% count
    top_20_count = max(1, int(len(grouped) * 0.20))
    top_20_share = float(grouped.head(top_20_count)[measure_col].sum() / total_val * 100.0)

    # ABC Classification: A (0-70%), B (70-90%), C (90-100%)
    class_a = len(grouped[grouped["cum_pct"] <= 0.70])
    class_b = len(grouped[(grouped["cum_pct"] > 0.70) & (grouped["cum_pct"] <= 0.90)])
    class_c = len(grouped[grouped["cum_pct"] > 0.90])

    top_contributors = grouped.head(5)[[dimension_col, measure_col]].to_dict(orient="records")

    return {
        "top20PercentItemCount": top_20_count,
        "totalItemCount": len(grouped),
        "top20PercentContributionPct": round(top_20_share, 1),
        "abcClassification": {
            "classA_Count": class_a,
            "classB_Count": class_b,
            "classC_Count": class_c,
            "classA_Threshold": "70% of value",
            "classB_Threshold": "next 20% of value",
            "classC_Threshold": "final 10% of value"
        },
        "topContributors": top_contributors
    }


def compute_business_kpis(
    df: pd.DataFrame,
    schema: dict[str, dict[str, Any]],
    domain: str
) -> dict[str, Any]:
    """
    Synthesizes domain-adapted business intelligence indicators and KPIs.
    """
    kpis: list[dict[str, Any]] = []
    domain_insights: dict[str, Any] = {}

    numeric_cols = [c for c, m in schema.items() if m.get("isMeasure", False) or pd.api.types.is_numeric_dtype(df[c].dtype)]
    cat_cols = [c for c, m in schema.items() if m.get("role") in ["category", "dimension", "geospatial_region"] and df[c].nunique() > 1]

    # 1. SALES & COMMERCE
    if "Sales" in domain or "Commerce" in domain:
        revenue_col = next((c for c in numeric_cols if any(r in c.lower() for r in ["revenue", "sales", "total_amount", "amount", "price"])), None)
        profit_col = next((c for c in numeric_cols if "profit" in c.lower() or "margin" in c.lower()), None)

        if revenue_col:
            total_rev = float(df[revenue_col].sum())
            mean_rev = float(df[revenue_col].mean())
            kpis.append({
                "id": "kpi-total-revenue",
                "label": f"Gross Volume ({revenue_col})",
                "value": total_rev,
                "format": "currency",
                "rationale": "Summed monetary revenue generated across all verified transactions."
            })
            kpis.append({
                "id": "kpi-aov",
                "label": "Average Order Value (AOV)",
                "value": mean_rev,
                "format": "currency",
                "rationale": "Mean spend per line item or transaction."
            })

            # Pareto & ABC if categorical dimension exists
            if cat_cols:
                primary_cat = cat_cols[0]
                pareto_data = compute_pareto_abc(df, primary_cat, revenue_col)
                domain_insights["paretoAnalysis"] = pareto_data

        if profit_col:
            total_profit = float(df[profit_col].sum())
            kpis.append({
                "id": "kpi-total-profit",
                "label": "Net Profit Contribution",
                "value": total_profit,
                "format": "currency",
                "rationale": "Aggregate profit registered across recorded periods."
            })

    # 2. HUMAN RESOURCES
    elif "Human Resources" in domain or "HR" in domain:
        salary_col = next((c for c in numeric_cols if any(s in c.lower() for s in ["salary", "compensation", "pay", "rate", "wage"])), None)
        dept_col = next((c for c in cat_cols if any(d in c.lower() for d in ["department", "dept", "team", "division"])), None)
        
        kpis.append({
            "id": "kpi-headcount",
            "label": "Total Workforce Count",
            "value": len(df),
            "format": "integer",
            "rationale": "Total active employee records evaluated."
        })

        if salary_col:
            avg_sal = float(df[salary_col].mean())
            kpis.append({
                "id": "kpi-avg-salary",
                "label": f"Mean Compensation ({salary_col})",
                "value": avg_sal,
                "format": "currency",
                "rationale": "Average base compensation per headcount."
            })

        if dept_col:
            top_depts = df[dept_col].value_counts().head(5).to_dict()
            domain_insights["departmentBreakdown"] = {str(k): int(v) for k, v in top_depts.items()}

    # 3. GENERAL BUSINESS & OPERATIONS (Fallback)
    else:
        for col in numeric_cols[:3]:
            series = pd.to_numeric(df[col], errors='coerce').dropna()
            if not series.empty:
                kpis.append({
                    "id": f"kpi-{col}",
                    "label": f"Cumulative {col}",
                    "value": float(series.sum()),
                    "format": "number",
                    "rationale": f"Total calculated aggregate volume for measure '{col}'."
                })

    return {
        "domain": domain,
        "kpiCards": kpis,
        "domainSpecificAnalytics": domain_insights
    }
