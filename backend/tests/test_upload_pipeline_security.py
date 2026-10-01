"""
Test Suite: Upload Pipeline Security, Magic Byte Verification & Formula Injection Neutralization
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from services.ingestion import (
    process_file_bytes,
    sanitize_filename,
    sanitize_formula_cell,
    verify_file_signature,
)


class TestUploadPipelineSecurity(unittest.TestCase):
    def test_filename_sanitization(self):
        """Ensure path traversal attacks in filenames are neutralized."""
        self.assertEqual(sanitize_filename("../../etc/passwd.csv"), "passwd.csv")
        self.assertEqual(sanitize_filename("..\\..\\windows\\system32\\calc.exe.csv"), "calc.exe.csv")
        self.assertEqual(sanitize_filename("my\x00_dataset.csv"), "my__dataset.csv")

    def test_magic_byte_verification(self):
        """Ensure executable and mismatched file signatures are rejected."""
        # Executable binary disguised as csv
        fake_csv_exe = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00"
        self.assertFalse(verify_file_signature(fake_csv_exe, "csv"))

        # Executable binary disguised as xlsx
        self.assertFalse(verify_file_signature(fake_csv_exe, "xlsx"))

        # Valid CSV
        valid_csv = b"col1,col2,col3\n1,2,3\n4,5,6"
        self.assertTrue(verify_file_signature(valid_csv, "csv"))

        # Valid XLSX (Zip magic bytes PK\x03\x04)
        valid_xlsx = b"PK\x03\x04\x14\x00\x06\x00"
        self.assertTrue(verify_file_signature(valid_xlsx, "xlsx"))

    def test_formula_injection_sanitization(self):
        """Ensure CSV/Excel formula injection triggers are escaped."""
        self.assertEqual(sanitize_formula_cell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0")
        self.assertEqual(sanitize_formula_cell("+1+1"), "'+1+1")
        self.assertEqual(sanitize_formula_cell("-2+3"), "'-2+3")
        self.assertEqual(sanitize_formula_cell("@SUM(1,2)"), "'@SUM(1,2)")
        self.assertEqual(sanitize_formula_cell("\tDangerousTab"), "'\tDangerousTab")
        self.assertEqual(sanitize_formula_cell("Normal Text Value"), "Normal Text Value")
        self.assertEqual(sanitize_formula_cell(12345), 12345)

    def test_csv_ingestion_with_formula_data(self):
        """Ensure full CSV ingestion properly escapes formulas in extracted dictionary records."""
        raw_csv = b"name,price,formula_payload\nProduct A,100,=1+1\nProduct B,200,@SUM(A1:A5)"
        _, clean_data = process_file_bytes(raw_csv, "test_file.csv")

        self.assertEqual(len(clean_data), 2)
        self.assertEqual(clean_data[0]["formula_payload"], "'=1+1")
        self.assertEqual(clean_data[1]["formula_payload"], "'@SUM(A1:A5)")

if __name__ == "__main__":
    unittest.main()
