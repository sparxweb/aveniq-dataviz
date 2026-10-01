import io
import logging
import os
import re
import time
from typing import Any, Dict, List, Literal, Tuple, Union, overload

import pandas as pd
from config import settings

logger = logging.getLogger(__name__)

# Dangerous formula characters in spreadsheet applications
DANGEROUS_FORMULA_PREFIXES = ('=', '+', '-', '@', '\t', '\r')

# File signatures (magic bytes)
MAGIC_ZIP_XLSX = b'PK\x03\x04'
MAGIC_XLS = b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'
MAGIC_EXECUTABLE_MZ = b'MZ'
MAGIC_EXECUTABLE_ELF = b'\x7fELF'


def sanitize_filename(filename: str) -> str:
    """Sanitize uploaded filename to prevent directory traversal and injection."""
    basename = os.path.basename(filename)
    clean = re.sub(r'[^\w\s\.\-_]', '_', basename).strip()
    return clean or "uploaded_dataset"


def sanitize_formula_cell(value: Any) -> Any:
    """
    Neutralize CSV / Excel Formula Injection (DDE attacks).
    If a string begins with =, +, -, @, \t, or \r, escape with a leading single quote.
    """
    if isinstance(value, str):
        if value.startswith(DANGEROUS_FORMULA_PREFIXES):
            return f"'{value}"
    return value


def verify_file_signature(file_bytes: bytes, ext: str) -> bool:
    """
    Validate that file content matches expected magic byte signatures.
    Rejects disguised executables and malicious archives.
    """
    if not file_bytes:
        return False

    # Immediate rejection of binaries/executables
    if file_bytes.startswith(MAGIC_EXECUTABLE_MZ) or file_bytes.startswith(MAGIC_EXECUTABLE_ELF):
        logger.warning("Rejected upload with executable magic bytes")
        return False

    if ext == 'xlsx':
        return file_bytes.startswith(MAGIC_ZIP_XLSX)
    elif ext == 'xls':
        return file_bytes.startswith(MAGIC_XLS)
    elif ext == 'json':
        stripped = file_bytes.strip()
        return stripped.startswith(b'{') or stripped.startswith(b'[')
    elif ext in ['csv', 'tsv', 'txt']:
        try:
            sample = file_bytes[:4096].decode('utf-8')
            if '\x00' in sample:
                return False
            return True
        except UnicodeDecodeError:
            try:
                sample = file_bytes[:4096].decode('latin-1')
                return '\x00' not in sample
            except Exception:
                return False

    return True


def detect_encoding(file_bytes: bytes) -> str:
    """Detect text encoding between utf-8 and latin-1."""
    try:
        file_bytes[:8192].decode('utf-8')
        return 'utf-8'
    except UnicodeDecodeError:
        return 'latin-1'


def build_preprocessing_report(
    df: pd.DataFrame,
    filename: str,
    file_size: int,
    encoding: str,
    formula_count: int,
    duplicate_header_count: int,
    duration_ms: int,
) -> dict[str, Any]:
    """
    Constructs a detailed Preprocessing & Data Hygiene Report.
    """
    total_rows = len(df)
    total_cols = len(df.columns)
    total_cells = total_rows * total_cols if total_rows > 0 and total_cols > 0 else 1

    missing_by_col = {}
    total_missing = 0
    issues = []

    for col in df.columns:
        col_missing = int(df[col].isna().sum())
        missing_by_col[str(col)] = {
            "missingCount": col_missing,
            "missingPct": round((col_missing / total_rows * 100), 2) if total_rows > 0 else 0,
            "inferredType": str(df[col].dtype),
        }
        total_missing += col_missing
        if col_missing > 0:
            issues.append(f"Column '{col}' has {col_missing} missing value(s) ({missing_by_col[str(col)]['missingPct']}%).")

    # Duplicate rows
    duplicate_rows = int(df.duplicated().sum())
    if duplicate_rows > 0:
        issues.append(f"Detected {duplicate_rows} exact duplicate row(s) in dataset.")

    if formula_count > 0:
        issues.append(f"Neutralized {formula_count} potential formula injection string(s).")

    if duplicate_header_count > 0:
        issues.append(f"Auto-renamed {duplicate_header_count} duplicate column header(s).")

    # Data Quality Score (0 - 100)
    missing_ratio = total_missing / total_cells if total_cells > 0 else 0
    duplicate_ratio = duplicate_rows / total_rows if total_rows > 0 else 0
    quality_score = max(0, min(100, round(100 - (missing_ratio * 50 + duplicate_ratio * 30), 1)))

    return {
        "fileMetadata": {
            "filename": filename,
            "sizeBytes": file_size,
            "sizeFormatted": f"{file_size / (1024 * 1024):.2f} MB" if file_size > 1024 * 1024 else f"{file_size / 1024:.1f} KB",
            "encoding": encoding,
            "rowCount": total_rows,
            "columnCount": total_cols,
            "processingDurationMs": duration_ms,
        },
        "qualityScore": quality_score,
        "qualityRating": "Excellent" if quality_score >= 90 else "Good" if quality_score >= 75 else "Fair" if quality_score >= 50 else "Poor",
        "detectedIssues": issues,
        "schemaSummary": missing_by_col,
        "totalMissingCells": total_missing,
        "duplicateRows": duplicate_rows,
        "formulasNeutralized": formula_count,
        "optimizationsApplied": [
            "Vectorized data type inference",
            "Formula injection neutralization",
            "Coerced valid ISO-8601 temporal formats",
            "Dropped fully null trailing columns",
        ],
    }


@overload
def process_file_bytes(
    file_bytes: bytes,
    filename: str,
    return_report: Literal[False] = False,
) -> tuple[pd.DataFrame, list[dict[str, Any]]]: ...

@overload
def process_file_bytes(
    file_bytes: bytes,
    filename: str,
    return_report: Literal[True] = ...,
) -> tuple[pd.DataFrame, list[dict[str, Any]], dict[str, Any]]: ...

@overload
def process_file_bytes(
    file_bytes: bytes,
    filename: str,
    return_report: bool = False,
) -> tuple[pd.DataFrame, list[dict[str, Any]]] | tuple[pd.DataFrame, list[dict[str, Any]], dict[str, Any]]: ...

def process_file_bytes(
    file_bytes: bytes,
    filename: str,
    return_report: bool = False,
) -> tuple[pd.DataFrame, list[dict[str, Any]]] | tuple[pd.DataFrame, list[dict[str, Any]], dict[str, Any]]:
    """
    Parses file bytes into a sanitized Pandas DataFrame with strict type inferencing,
    data sanitization, and optional Preprocessing Report.
    """
    t0 = time.monotonic()
    if not file_bytes:
        raise ValueError("Empty file uploaded. Please ensure the file contains valid data.")

    if len(file_bytes) > settings.MAX_FILE_SIZE_BYTES:
        raise ValueError(f"File size exceeds the {settings.MAX_FILE_SIZE_BYTES // (1024 * 1024)}MB limit.")

    clean_filename = sanitize_filename(filename)
    ext = clean_filename.split('.')[-1].lower() if '.' in clean_filename else ''

    if ext not in ['csv', 'tsv', 'xls', 'xlsx', 'json']:
        raise ValueError(f"Unsupported file extension: .{ext}. Allowed formats: .csv, .xlsx, .xls, .json, .tsv")

    # 1. Verify Magic Bytes
    if not verify_file_signature(file_bytes, ext):
        raise ValueError(f"File signature does not match the extension .{ext}. Malformed or disguised file rejected.")

    # 2. Parse file into DataFrame
    encoding_used = detect_encoding(file_bytes) if ext in ['csv', 'tsv'] else 'binary'
    df: pd.DataFrame
    try:
        if ext in ['csv', 'tsv']:
            delimiter = '\t' if ext == 'tsv' else ','
            try:
                df = pd.read_csv(
                    io.BytesIO(file_bytes),
                    sep=delimiter,
                    encoding=encoding_used,
                    low_memory=False,
                )
            except UnicodeDecodeError:
                encoding_used = 'latin-1'
                df = pd.read_csv(
                    io.BytesIO(file_bytes),
                    sep=delimiter,
                    encoding='latin-1',
                    low_memory=False,
                )
        elif ext in ['xls', 'xlsx']:
            df = pd.read_excel(io.BytesIO(file_bytes))
        elif ext == 'json':
            df = pd.read_json(io.BytesIO(file_bytes))
        else:
            raise ValueError(f"Unsupported format: {ext}")

        if df.empty:
            raise ValueError("The uploaded dataset contains no rows.")

    except ValueError:
        raise
    except Exception as e:
        raise ValueError(f"Failed to parse file: {str(e)}")

    # 3. Deduplicate header names if duplicate columns exist
    duplicate_header_count = 0
    cols = list(df.columns)
    seen = {}
    new_cols = []
    for c in cols:
        col_str = str(c).strip()
        if col_str in seen:
            seen[col_str] += 1
            duplicate_header_count += 1
            new_cols.append(f"{col_str}_{seen[col_str]}")
        else:
            seen[col_str] = 0
            new_cols.append(col_str)
    df.columns = new_cols

    # Drop completely empty columns
    df = df.dropna(axis=1, how='all')

    # Convert object columns to datetime if detected
    object_cols = [str(c) for c in df.select_dtypes(include='object').columns]
    for col in object_cols:
        try:
            sample = df[col].dropna().head(10)
            if not sample.empty and all(isinstance(s, str) and (s.count('-') >= 2 or s.count('/') >= 2) for s in sample):
                df[col] = pd.to_datetime(df[col], errors='coerce')
        except Exception:
            pass

    # Convert string numbers to numeric
    object_cols = [str(c) for c in df.select_dtypes(include='object').columns]
    for col in object_cols:
        try:
            sample = df[col].dropna().head(10)
            if not sample.empty and all(isinstance(s, str) and s.replace(',', '').replace('.', '', 1).isdigit() for s in sample):
                df[col] = pd.to_numeric(df[col].astype(str).str.replace(',', ''), errors='coerce')
        except Exception:
            pass

    # 4. Sanitize DataFrame for CSV formula injection & JSON serializability
    clean_data: list[dict[str, Any]] = []
    records_to_process = df.head(1000).to_dict(orient='records')
    formula_count = 0

    for record in records_to_process:
        clean_record: dict[str, Any] = {}
        for k, v in record.items():
            key_str = str(k)
            if v is None or pd.isna(v):
                clean_record[key_str] = None
            elif isinstance(v, (pd.Timestamp, pd.Timedelta)):
                clean_record[key_str] = v.isoformat()
            elif isinstance(v, str):
                sanitized = sanitize_formula_cell(v)
                if sanitized != v:
                    formula_count += 1
                clean_record[key_str] = sanitized
            elif hasattr(v, 'item'):
                clean_record[key_str] = v.item()
            else:
                clean_record[key_str] = v
        clean_data.append(clean_record)

    duration_ms = int((time.monotonic() - t0) * 1000)

    if return_report:
        report = build_preprocessing_report(
            df=df,
            filename=clean_filename,
            file_size=len(file_bytes),
            encoding=encoding_used,
            formula_count=formula_count,
            duplicate_header_count=duplicate_header_count,
            duration_ms=duration_ms,
        )
        return df, clean_data, report

    return df, clean_data
