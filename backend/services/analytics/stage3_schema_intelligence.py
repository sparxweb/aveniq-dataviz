"""
Stage 3: Deterministic Schema Intelligence & Semantic Classification Engine
Classifies columns into 14 deterministic semantic roles with statistical confidence,
detects business domains, and accepts user overrides.
"""

import re
from typing import Any, Dict, Optional, Tuple

import numpy as np
import pandas as pd

VALID_ROLES = {
    "identifier",
    "category",
    "dimension",
    "continuous_measure",
    "discrete_measure",
    "date",
    "timestamp",
    "currency",
    "percentage",
    "geospatial_lat",
    "geospatial_long",
    "geospatial_region",
    "free_text",
    "binary_flag",
    "ordinal"
}

DOMAIN_SIGNATURES = {
    "Sales & Commerce": ["revenue", "sales", "price", "discount", "order", "product", "sku", "customer", "profit", "margin", "quantity", "cart", "invoice"],
    "Human Resources": ["employee", "department", "salary", "compensation", "hire", "tenure", "attrition", "turnover", "performance", "job", "manager"],
    "Financial Analytics": ["balance", "asset", "liability", "equity", "cash", "expense", "budget", "variance", "ebitda", "capital", "roi", "interest"],
    "Supply Chain & Logistics": ["inventory", "warehouse", "stock", "shipping", "freight", "transit", "delivery", "supplier", "vendor", "carrier"],
    "Healthcare & Life Sciences": ["patient", "diagnosis", "dosage", "treatment", "clinic", "hospital", "physician", "trial", "outcome", "symptom"]
}


def classify_column_semantic(series: pd.Series, col_name: str) -> dict[str, Any]:
    """
    Deterministically determines semantic role, subtype, and confidence level.
    """
    name_lower = str(col_name).lower().strip()
    valid_series = series.dropna()
    valid_count = len(valid_series)
    unique_count = valid_series.nunique()
    cardinality_ratio = (unique_count / valid_count) if valid_count > 0 else 0.0

    # 1. Check for identifier
    id_regex = r'(^id$|_id$|^uuid$|^key$|^code$|^sku$|^guid$|^order_number$|^receipt$)'
    if re.search(id_regex, name_lower) and cardinality_ratio > 0.5:
        return {
            "role": "identifier",
            "isMeasure": False,
            "confidence": 0.95 if cardinality_ratio > 0.9 else 0.80,
            "rationale": "High uniqueness matching identifier naming nomenclature."
        }

    # 2. Check for geospatial coordinates & regions
    if name_lower in ["lat", "latitude", "y_coord"] and pd.api.types.is_numeric_dtype(series.dtype):
        return {"role": "geospatial_lat", "isMeasure": False, "confidence": 0.98, "rationale": "Latitude coordinate detected."}
    if name_lower in ["lon", "long", "longitude", "x_coord"] and pd.api.types.is_numeric_dtype(series.dtype):
        return {"role": "geospatial_long", "isMeasure": False, "confidence": 0.98, "rationale": "Longitude coordinate detected."}
    if any(geo in name_lower for geo in ["country", "state", "city", "region", "province", "postal", "zip", "territory"]):
        return {"role": "geospatial_region", "isMeasure": False, "confidence": 0.90, "rationale": "Geographic territory dimension."}

    # 3. Check for currency & percentage indicators
    if any(curr in name_lower for curr in ["price", "cost", "revenue", "profit", "amount", "salary", "fee", "tax", "usd", "eur", "gbp", "inr"]):
        if pd.api.types.is_numeric_dtype(series.dtype):
            return {"role": "currency", "isMeasure": True, "confidence": 0.92, "rationale": "Monetary fiscal metric detected."}
    if any(pct in name_lower for pct in ["pct", "percent", "rate", "ratio", "margin", "share", "%"]):
        if pd.api.types.is_numeric_dtype(series.dtype):
            return {"role": "percentage", "isMeasure": True, "confidence": 0.90, "rationale": "Proportional rate or percentage metric."}

    # 4. Check for Datetime / Timestamp
    if pd.api.types.is_datetime64_any_dtype(series.dtype):
        role = "timestamp" if "time" in name_lower or (valid_count > 0 and hasattr(valid_series.iloc[0], 'hour') and valid_series.iloc[0].hour > 0) else "date"
        return {"role": role, "isMeasure": False, "confidence": 0.99, "rationale": "Native datetime series format."}

    # Datetime string parsing attempt
    if any(dt in name_lower for dt in ["date", "timestamp", "created_at", "updated_at", "closed_at", "period", "year"]):
        try:
            pd.to_datetime(valid_series.head(20), errors='raise')
            return {"role": "date", "isMeasure": False, "confidence": 0.88, "rationale": "Chronological timestamp parsed from string pattern."}
        except Exception:
            pass

    # 5. Check for Boolean / Binary flag
    if pd.api.types.is_bool_dtype(series.dtype) or unique_count == 2:
        val_set = set(valid_series.head(100).astype(str).str.lower().unique())
        if val_set.issubset({"true", "false", "0", "1", "yes", "no", "t", "f"}):
            return {"role": "binary_flag", "isMeasure": False, "confidence": 0.95, "rationale": "Binary two-state indicator flag."}

    # 6. Quantitative Numerical Measures
    if pd.api.types.is_numeric_dtype(series.dtype):
        # Check if discrete or continuous
        numeric_valid = pd.to_numeric(valid_series, errors='coerce').dropna()
        is_integer = np.all(np.equal(np.mod(numeric_valid, 1), 0))
        if is_integer and unique_count <= 10:
            return {"role": "discrete_measure", "isMeasure": True, "confidence": 0.85, "rationale": "Discrete low-cardinality count or rating."}
        return {"role": "continuous_measure", "isMeasure": True, "confidence": 0.90, "rationale": "Continuous quantitative scale."}

    # 7. Textual / Categorical
    if not valid_series.empty:
        avg_len = valid_series.astype(str).head(50).str.len().mean()
        if avg_len > 60:
            return {"role": "free_text", "isMeasure": False, "confidence": 0.85, "rationale": "High-length free-form textual descriptions."}
        if unique_count <= 35:
            return {"role": "category", "isMeasure": False, "confidence": 0.88, "rationale": "Discrete categorical segmentation."}

    return {"role": "dimension", "isMeasure": False, "confidence": 0.70, "rationale": "General analytical dimension."}


def infer_domain(df: pd.DataFrame) -> tuple[str, float]:
    """
    Evaluates column naming vectors and sample tokens to classify business domain.
    Returns domain name and confidence score (0.0 - 1.0).
    """
    col_names = " ".join([str(c).lower() for c in df.columns])
    scores: dict[str, int] = {}

    for domain, keywords in DOMAIN_SIGNATURES.items():
        match_count = sum(1 for kw in keywords if kw in col_names)
        if match_count > 0:
            scores[domain] = match_count

    if not scores:
        return "General Business Analytics", 0.60

    best_domain = max(scores, key=lambda k: scores[k])
    confidence = min(0.98, round(0.55 + (scores[best_domain] * 0.10), 2))
    return best_domain, confidence


def classify_schema(
    df: pd.DataFrame,
    user_overrides: dict[str, str] | None = None
) -> dict[str, Any]:
    """
    Executes deterministic schema classification across all columns, applying
    user overrides where specified.
    """
    user_overrides = user_overrides or {}
    domain, domain_confidence = infer_domain(df)
    schema_map: dict[str, dict[str, Any]] = {}

    for col in df.columns:
        col_str = str(col)
        classification = classify_column_semantic(df[col], col_str)

        # Apply user override if requested and valid
        if col_str in user_overrides:
            override_role = user_overrides[col_str]
            if override_role in VALID_ROLES:
                classification["role"] = override_role
                classification["isMeasure"] = override_role in ["continuous_measure", "discrete_measure", "currency", "percentage"]
                classification["confidence"] = 1.0
                classification["rationale"] = f"User explicitly verified classification as '{override_role}'."
                classification["isOverridden"] = True

        schema_map[col_str] = classification

    return {
        "domain": domain,
        "domainConfidence": domain_confidence,
        "schema": schema_map
    }
