"""
Stage 1: Enterprise Data Ingestion Engine
Handles multi-format parsing, MIME/magic byte security checks, formula injection neutralization,
and chunk-based memory-safe streaming for enterprise datasets.
"""

import io
import logging
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd

logger = logging.getLogger(__name__)

# Dangerous formula prefixes used in spreadsheet DDE injection attacks
DANGEROUS_FORMULA_PREFIXES = ('=', '+', '-', '@', '\t', '\r')

# File signatures (magic bytes)
MAGIC_ZIP_XLSX = b'PK\x03\x04'
MAGIC_XLS = b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'
MAGIC_EXECUTABLE_MZ = b'MZ'
MAGIC_EXECUTABLE_ELF = b'\x7fELF'

MAX_STREAMING_MEMORY_MB = 150  # Switch to chunked reading if estimated size exceeds threshold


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
    if isinstance(value, str) and value.startswith(DANGEROUS_FORMULA_PREFIXES):
        return f"'{value}"
    return value


def verify_file_signature(file_bytes: bytes, ext: str) -> bool:
    """
    Validate that file content matches expected magic byte signatures.
    Rejects disguised executables and malicious archives.
    """
    if not file_bytes:
        return False

    # Disallow executable formats
    if file_bytes.startswith(MAGIC_EXECUTABLE_MZ) or file_bytes.startswith(MAGIC_EXECUTABLE_ELF):
        logger.warning("Rejected upload matching executable magic byte signatures.")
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
            return '\x00' not in sample
        except UnicodeDecodeError:
            try:
                sample = file_bytes[:4096].decode('latin-1')
                return '\x00' not in sample
            except Exception:
                return False

    return True


def detect_encoding(file_bytes: bytes) -> str:
    """Detect text encoding between utf-8, latin-1, and ascii."""
    sample = file_bytes[:16384]
    try:
        sample.decode('utf-8')
        return 'utf-8'
    except UnicodeDecodeError:
        try:
            sample.decode('latin-1')
            return 'latin-1'
        except UnicodeDecodeError:
            return 'ascii'


def deduplicate_headers(columns: list[str]) -> tuple[list[str], int]:
    """Ensure all column names are unique and valid, resolving collisions with deterministic increments."""
    seen: dict[str, int] = {}
    deduped = []
    rename_count = 0
    for i, col in enumerate(columns):
        col_str = str(col).strip() if col is not None and str(col).strip() else f"Column_{i+1}"
        # Neutralize formulas in headers
        col_str = sanitize_formula_cell(col_str)
        if col_str in seen:
            seen[col_str] += 1
            rename_count += 1
            deduped.append(f"{col_str}_{seen[col_str]}")
        else:
            seen[col_str] = 0
            deduped.append(col_str)
    return deduped, rename_count


class IngestionError(Exception):
    """Structured error raised when dataset fails ingestion checks."""
    def __init__(self, message: str, remediation: str, code: str = "INGESTION_ERROR"):
        super().__init__(message)
        self.message = message
        self.remediation = remediation
        self.code = code


def ingest_dataset_bytes(file_bytes: bytes, filename: str) -> tuple[pd.DataFrame, dict[str, Any]]:
    """
    Primary ingestion entry point.
    Validates, parses, sanitizes, and returns a verified DataFrame with a preprocessing report.
    """
    t0 = time.monotonic()
    clean_name = sanitize_filename(filename)
    file_size = len(file_bytes)

    if file_size == 0:
        raise IngestionError(
            message="Uploaded file is completely empty (0 bytes).",
            remediation="Ensure the uploaded file contains tabular data before submitting.",
            code="EMPTY_FILE"
        )

    ext = clean_name.rsplit('.', 1)[-1].lower() if '.' in clean_name else ''
    if ext not in ['csv', 'xlsx', 'xls', 'json', 'tsv', 'txt']:
        raise IngestionError(
            message=f"Unsupported file format: '.{ext}'.",
            remediation="Supported formats are CSV, XLSX, XLS, JSON, and TSV.",
            code="UNSUPPORTED_FORMAT"
        )

    if not verify_file_signature(file_bytes, ext):
        raise IngestionError(
            message="File signature verification failed. Content does not match file extension.",
            remediation="Verify that the file is not corrupted or disguised as another format.",
            code="SIGNATURE_MISMATCH"
        )

    encoding = detect_encoding(file_bytes) if ext in ['csv', 'tsv', 'txt', 'json'] else 'binary'
    df: pd.DataFrame | None = None

    try:
        if ext in ['csv', 'tsv', 'txt']:
            delimiter = '\t' if ext == 'tsv' else ','
            # Streaming/chunk-based reading for large files (>10MB)
            if file_size > 10 * 1024 * 1024:
                chunks = []
                for chunk in pd.read_csv(
                    io.BytesIO(file_bytes),
                    encoding=encoding,
                    sep=delimiter,
                    chunksize=25000,
                    low_memory=False,
                    on_bad_lines='skip'
                ):
                    chunks.append(chunk)
                df = pd.concat(chunks, ignore_index=True) if chunks else pd.DataFrame()
            else:
                df = pd.read_csv(
                    io.BytesIO(file_bytes),
                    encoding=encoding,
                    sep=delimiter,
                    low_memory=False,
                    on_bad_lines='skip'
                )

        elif ext == 'xlsx':
            df = pd.read_excel(io.BytesIO(file_bytes), engine='openpyxl')

        elif ext == 'xls':
            df = pd.read_excel(io.BytesIO(file_bytes), engine='xlrd')

        elif ext == 'json':
            try:
                df = pd.read_json(io.BytesIO(file_bytes), orient='records')
            except ValueError:
                df = pd.read_json(io.BytesIO(file_bytes))

    except Exception as e:
        logger.error("Parser failure during dataset ingestion: %s", e)
        raise IngestionError(
            message=f"Failed to parse dataset records: {str(e)}",
            remediation="Check for malformed rows, unescaped quotes, or corrupted headers.",
            code="PARSE_FAILURE"
        )

    if df is None or df.empty:
        raise IngestionError(
            message="Parsed dataset contains no data rows.",
            remediation="Ensure the table has at least one header row and one valid data record.",
            code="EMPTY_DATASET"
        )

    # 1. Header Deduplication and sanitization
    original_columns = list(df.columns)
    clean_cols, rename_count = deduplicate_headers(original_columns)
    df.columns = pd.Index(clean_cols)

    # 2. Formula injection sanitization across object/string cells
    formula_count = 0
    string_cols = [
        col for col in df.columns
        if pd.api.types.is_string_dtype(df[col]) or pd.api.types.is_object_dtype(df[col])
    ]
    for col in string_cols:
        mask = df[col].astype(str).str.startswith(DANGEROUS_FORMULA_PREFIXES, na=False)
        count = int(mask.sum())
        if count > 0:
            formula_count += count
            df[col] = df[col].map(sanitize_formula_cell)

    # 3. Drop entirely empty rows/columns
    initial_rows = len(df)
    df.dropna(how='all', inplace=True)
    df.dropna(axis=1, how='all', inplace=True)
    dropped_rows = initial_rows - len(df)

    if df.empty:
        raise IngestionError(
            message="Dataset consists entirely of empty null rows.",
            remediation="Provide a dataset with non-null values.",
            code="ALL_NULL_ROWS"
        )

    duration_ms = int((time.monotonic() - t0) * 1000)

    report: dict[str, Any] = {
        "filename": clean_name,
        "format": ext,
        "fileSizeBytes": file_size,
        "encoding": encoding,
        "rowCount": len(df),
        "columnCount": len(df.columns),
        "droppedEmptyRows": dropped_rows,
        "deduplicatedHeaders": rename_count,
        "sanitizedFormulas": formula_count,
        "ingestionDurationMs": duration_ms,
        "status": "VALIDATED"
    }

    return df, report
