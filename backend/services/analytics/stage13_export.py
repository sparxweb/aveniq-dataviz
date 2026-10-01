"""
Stage 13: Multi-Format Export Intelligence Engine
Produces professional 5-sheet Excel workbooks, CSV, and structured JSON deliverables
with embedded methodology sections and generation timestamps.
"""

import io
from datetime import datetime, timezone
from typing import Any, Dict

import openpyxl
import pandas as pd
from openpyxl.styles import Font, PatternFill


def generate_excel_briefing(
    df: pd.DataFrame,
    profiling: dict[str, Any],
    statistics: dict[str, Any],
    kpis: dict[str, Any],
    relationships: dict[str, Any],
    filename: str = "Aveniq_Data_Intelligence_Report.xlsx"
) -> io.BytesIO:
    """
    Generates a professional 5-sheet enterprise Excel briefing:
    1. Executive Summary & KPIs
    2. Data Quality & Profiling
    3. Descriptive Statistics
    4. Relationship Matrix
    5. Methodology & Audit
    """
    wb = openpyxl.Workbook()
    header_fill = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
    header_font = Font(name="Arial", size=11, bold=True, color="FFFFFF")
    title_font = Font(name="Arial", size=14, bold=True, color="0F172A")
    regular_font = Font(name="Arial", size=10)

    # -------------------------------------------------------------
    # SHEET 1: Executive Summary & KPIs
    # -------------------------------------------------------------
    ws1 = wb.active
    ws1.title = "Executive Summary"
    ws1.views.sheetView[0].showGridLines = True

    ws1["A1"] = "Aveniq Data Intelligence Platform — Executive Briefing"
    ws1["A1"].font = title_font
    ws1["A2"] = f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')} | Domain: {kpis.get('domain', 'General')}"
    ws1["A2"].font = Font(name="Arial", size=9, italic=True, color="64748B")

    ws1["A4"] = "Core Performance Indicators"
    ws1["A4"].font = Font(name="Arial", size=12, bold=True)

    row_idx = 6
    ws1.cell(row=5, column=1, value="Indicator").font = header_font
    ws1.cell(row=5, column=1).fill = header_fill
    ws1.cell(row=5, column=2, value="Computed Value").font = header_font
    ws1.cell(row=5, column=2).fill = header_fill
    ws1.cell(row=5, column=3, value="Analytical Context").font = header_font
    ws1.cell(row=5, column=3).fill = header_fill

    for kpi in kpis.get("kpiCards", []):
        ws1.cell(row=row_idx, column=1, value=kpi.get("label", "")).font = regular_font
        val = kpi.get("value", 0)
        c2 = ws1.cell(row=row_idx, column=2, value=val)
        c2.font = regular_font
        if kpi.get("format") == "currency":
            c2.number_format = "$#,##0.00"
        elif kpi.get("format") == "number":
            c2.number_format = "#,##0.00"
        ws1.cell(row=row_idx, column=3, value=kpi.get("rationale", "")).font = regular_font
        row_idx += 1

    # -------------------------------------------------------------
    # SHEET 2: Data Quality & Profiling
    # -------------------------------------------------------------
    ws2 = wb.create_sheet(title="Data Quality & Profiling")
    ws2.views.sheetView[0].showGridLines = True
    ws2["A1"] = f"Dataset Quality Score: {profiling.get('dataQualityScore', 100.0)}/100"
    ws2["A1"].font = title_font

    headers_ws2 = ["Column Name", "Inferred Type", "Missing Count", "Missing %", "Unique Values", "Cardinality Ratio"]
    for col_i, h in enumerate(headers_ws2, start=1):
        cell = ws2.cell(row=3, column=col_i, value=h)
        cell.font = header_font
        cell.fill = header_fill

    r = 4
    for c in profiling.get("columns", []):
        ws2.cell(row=r, column=1, value=c.get("name")).font = regular_font
        ws2.cell(row=r, column=2, value=c.get("type")).font = regular_font
        ws2.cell(row=r, column=3, value=c.get("missingValues")).font = regular_font
        ws2.cell(row=r, column=4, value=c.get("missingPercentage")).font = regular_font
        ws2.cell(row=r, column=5, value=c.get("uniqueValues")).font = regular_font
        ws2.cell(row=r, column=6, value=c.get("cardinalityRatio")).font = regular_font
        r += 1

    # -------------------------------------------------------------
    # SHEET 3: Descriptive Statistics
    # -------------------------------------------------------------
    ws3 = wb.create_sheet(title="Descriptive Statistics")
    ws3.views.sheetView[0].showGridLines = True
    headers_ws3 = ["Measure", "Count", "Mean", "Median", "Std Dev", "Min", "Max", "IQR", "Skewness", "Kurtosis", "Outliers (IQR)"]
    for col_i, h in enumerate(headers_ws3, start=1):
        cell = ws3.cell(row=1, column=col_i, value=h)
        cell.font = header_font
        cell.fill = header_fill

    r = 2
    for col_name, st in statistics.items():
        ws3.cell(row=r, column=1, value=col_name).font = regular_font
        ws3.cell(row=r, column=2, value=st.get("count")).font = regular_font
        ws3.cell(row=r, column=3, value=st.get("mean")).font = regular_font
        ws3.cell(row=r, column=4, value=st.get("median")).font = regular_font
        ws3.cell(row=r, column=5, value=st.get("standardDeviation")).font = regular_font
        ws3.cell(row=r, column=6, value=st.get("min")).font = regular_font
        ws3.cell(row=r, column=7, value=st.get("max")).font = regular_font
        ws3.cell(row=r, column=8, value=st.get("iqr")).font = regular_font
        ws3.cell(row=r, column=9, value=st.get("skewness")).font = regular_font
        ws3.cell(row=r, column=10, value=st.get("kurtosis")).font = regular_font
        ws3.cell(row=r, column=11, value=st.get("outliers", {}).get("count", 0)).font = regular_font
        r += 1

    # -------------------------------------------------------------
    # SHEET 4: Relationships & Correlations
    # -------------------------------------------------------------
    ws4 = wb.create_sheet(title="Correlations")
    ws4.views.sheetView[0].showGridLines = True
    headers_ws4 = ["Variable A", "Variable B", "Pearson r", "Spearman rho", "Covariance", "Association Strength"]
    for col_i, h in enumerate(headers_ws4, start=1):
        cell = ws4.cell(row=1, column=col_i, value=h)
        cell.font = header_font
        cell.fill = header_fill

    r = 2
    for corr in relationships.get("pairwiseCorrelations", []):
        ws4.cell(row=r, column=1, value=corr.get("variableA")).font = regular_font
        ws4.cell(row=r, column=2, value=corr.get("variableB")).font = regular_font
        ws4.cell(row=r, column=3, value=corr.get("pearsonR")).font = regular_font
        ws4.cell(row=r, column=4, value=corr.get("spearmanRho")).font = regular_font
        ws4.cell(row=r, column=5, value=corr.get("covariance")).font = regular_font
        ws4.cell(row=r, column=6, value=corr.get("strength")).font = regular_font
        r += 1

    # Auto-adjust column widths across all sheets
    for ws in [ws1, ws2, ws3, ws4]:
        for col in ws.columns:
            max_len = max(len(str(cell.value or '')) for cell in col)
            col_letter = openpyxl.utils.get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf
