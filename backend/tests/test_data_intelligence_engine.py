"""
Test Suite: Data Intelligence, Profiling, BI Reasoning & Visualization Recommendations
A&W Pvt. Ltd.
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from services.bi_reasoning import generate_insights, generate_reports
from services.ingestion import process_file_bytes
from services.profiling_engine import profile_data
from services.semantic_engine import classify_domain
from services.visualization_engine import recommend_charts


class TestDataIntelligenceEngine(unittest.TestCase):
    def setUp(self):
        # Sample realistic dataset: 10 records with Dates, Categories, and Metrics
        csv_content = (
            b"Date,Region,Product,Sales,Units,Discount\n"
            b"2026-01-01,North,Alpha,1200,10,0.05\n"
            b"2026-01-02,South,Beta,2500,20,0.10\n"
            b"2026-01-03,North,Gamma,1800,15,0.05\n"
            b"2026-01-04,West,Alpha,3100,25,0.15\n"
            b"2026-01-05,East,Beta,900,8,0.00\n"
            b"2026-01-06,North,Beta,2100,18,0.08\n"
            b"2026-01-07,South,Alpha,1600,14,0.05\n"
            b"2026-01-08,West,Gamma,4200,32,0.20\n"
            b"2026-01-09,East,Alpha,1100,9,0.05\n"
            b"2026-01-10,North,Gamma,2800,22,0.12\n"
        )
        
        self.df, self.clean_data, self.prep_report = process_file_bytes(
            csv_content, "enterprise_sales_q1.csv", return_report=True
        )

    def test_preprocessing_report_generation(self):
        """Verify preprocessing report calculates metrics and data hygiene score."""
        self.assertIsNotNone(self.prep_report)
        self.assertEqual(self.prep_report["fileMetadata"]["rowCount"], 10)
        self.assertEqual(self.prep_report["fileMetadata"]["columnCount"], 6)
        self.assertEqual(self.prep_report["qualityRating"], "Excellent")
        self.assertEqual(self.prep_report["totalMissingCells"], 0)
        self.assertEqual(self.prep_report["duplicateRows"], 0)

    def test_profiling_engine_metrics(self):
        """Verify column profiling computes accurate numerical and categorical stats."""
        stats = profile_data(self.df)
        self.assertEqual(stats["rowCount"], 10)
        self.assertEqual(stats["columnCount"], 6)

        # Inspect Sales column
        sales_col = next(c for c in stats["columns"] if c["name"] == "Sales")
        self.assertEqual(sales_col["type"], "number")
        self.assertEqual(sales_col["min"], 900.0)
        self.assertEqual(sales_col["max"], 4200.0)
        self.assertEqual(sales_col["mean"], 2130.0)
        self.assertIn("stdDev", sales_col)
        self.assertIn("skewness", sales_col)
        self.assertIn("iqr", sales_col)

        # Inspect Region column (should be identified as geospatial)
        region_col = next(c for c in stats["columns"] if c["name"] == "Region")
        self.assertEqual(region_col["type"], "geospatial")
        self.assertIn("categories", region_col)

    def test_bi_reasoning_and_correlations(self):
        """Verify correlation detection between Sales and Units (which are strongly correlated)."""
        stats = profile_data(self.df)
        domain = classify_domain(self.df, "enterprise_sales_q1.csv")
        insights = generate_insights(self.df, stats, domain)

        # There should be an insight detecting strong correlation between Sales and Units
        corr_insights = [i for i in insights if i["type"] == "trend"]
        self.assertTrue(len(corr_insights) > 0, "Expected at least one correlation insight")
        self.assertTrue(any("Sales" in i["title"] and "Units" in i["title"] for i in corr_insights))

        # Check narrative reports
        reports = generate_reports(self.df, stats, domain, insights)
        self.assertIn("executiveSummary", reports)
        self.assertIn("keyTakeaways", reports["executiveSummary"])
        self.assertGreater(len(reports["executiveSummary"]["keyTakeaways"]), 0)

    def test_visualization_recommendations(self):
        """Verify visualization engine recommends diverse appropriate charts."""
        stats = profile_data(self.df)
        domain = classify_domain(self.df, "enterprise_sales_q1.csv")
        charts = recommend_charts(self.df, stats, domain)

        types_recommended = {c["type"] for c in charts}
        # Given Dates, Geospatial, and Numbers, we expect kpi, line, bar, area, scatter, etc.
        self.assertIn("kpi", types_recommended)
        self.assertIn("line", types_recommended)
        self.assertIn("bar", types_recommended)
        self.assertIn("scatter", types_recommended)

        for chart in charts:
            self.assertIn("description", chart)
            self.assertTrue(len(chart["description"]) > 10)

if __name__ == "__main__":
    unittest.main()
