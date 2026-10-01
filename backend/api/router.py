import logging
import math
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from fastapi import APIRouter, File, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from services.bi_reasoning import generate_insights, generate_reports
from services.ingestion import process_file_bytes
from services.profiling_engine import profile_data
from services.semantic_engine import classify_domain
from services.visualization_engine import recommend_charts

logger = logging.getLogger(__name__)

router = APIRouter()

class AnalyzeResponse(BaseModel):
    rowCount: int
    columnCount: int
    columns: list[dict[str, Any]]
    insights: list[dict[str, Any]]
    recommendedCharts: list[dict[str, Any]]
    domain: str | None = None
    reports: dict[str, Any] | None = None
    data: list[dict[str, Any]] | None = None
    preprocessingReport: dict[str, Any] | None = None


def sanitize_for_json(obj: Any) -> Any:
    """Recursively converts all numpy, pandas, and custom objects to standard Python JSON primitives."""
    if obj is None:
        return None
    
    # Primitives & Numpy types
    if isinstance(obj, (int, np.integer)):
        return int(obj)
        
    if isinstance(obj, (float, np.floating)):
        if math.isnan(obj) or math.isinf(obj):
            return None
        return float(obj)
        
    if isinstance(obj, (bool, np.bool_)):
        return bool(obj)
        
    if isinstance(obj, (pd.Timestamp, pd.Timedelta)):
        return obj.isoformat()
        
    if hasattr(obj, 'isoformat') and callable(obj.isoformat):
        return obj.isoformat()
        
    if isinstance(obj, np.ndarray):
        return [sanitize_for_json(x) for x in obj.tolist()]
        
    if isinstance(obj, dict):
        return {str(k): sanitize_for_json(v) for k, v in obj.items()}
        
    if isinstance(obj, (list, tuple, set)):
        return [sanitize_for_json(x) for x in obj]
        
    if hasattr(obj, 'item') and callable(obj.item):
        try:
            return sanitize_for_json(obj.item())
        except Exception:
            pass

    try:
        if pd.isna(obj):
            return None
    except Exception:
        pass

    return obj


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_dataset(file: UploadFile = File(...)):
    try:
        if not file.filename:
            raise ValueError("No file uploaded")
            
        file_bytes = await file.read()
        
        # 1. Ingestion & Preprocessing with Data Hygiene Report
        df, clean_data, prep_report = process_file_bytes(file_bytes, file.filename, return_report=True)
        
        # 2. Semantic Analysis
        domain = classify_domain(df, file.filename)
        
        # 3. Profiling
        stats = profile_data(df)
        
        # 4. BI Reasoning & Insights Synthesis
        insights = generate_insights(df, stats, domain)
        reports = generate_reports(df, stats, domain, insights)
        
        # 5. Visualization Recommendations
        charts = recommend_charts(df, stats, domain)
        
        return AnalyzeResponse(
            rowCount=int(stats["rowCount"]),
            columnCount=int(stats["columnCount"]),
            columns=sanitize_for_json(stats["columns"]),
            insights=sanitize_for_json(insights),
            recommendedCharts=sanitize_for_json(charts),
            domain=str(domain),
            reports=sanitize_for_json(reports),
            data=sanitize_for_json(clean_data),
            preprocessingReport=sanitize_for_json(prep_report),
        )
    except ValueError as ve:
        logger.warning(f"Validation error during upload: {ve}")
        return JSONResponse(
            status_code=422,
            content={"detail": str(ve), "error_code": "VALIDATION_ERROR"}
        )
    except Exception as e:
        logger.error(f"Error processing dataset: {e}", exc_info=True)
        return JSONResponse(
            status_code=500,
            content={"detail": f"Failed to process the dataset. Error: {str(e)}", "error_code": "PROCESSING_ERROR"}
        )
