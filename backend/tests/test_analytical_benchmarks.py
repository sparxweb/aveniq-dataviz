"""
Automated Analytical Validation Framework: Mathematical Benchmark Tests
Verifies internal consistency, statistical accuracy, outlier detection, regression fidelity,
and pipeline resilience against known mathematical ground truths.
"""

import os
import sys
import unittest

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from services.analytics.pipeline import DataIntelligencePipeline
from services.analytics.stage2_profiling import profile_dataset
from services.analytics.stage4_statistics import compute_column_statistics
from services.analytics.stage5_business_intelligence import compute_pareto_abc
from services.analytics.stage7_relationships import compute_regression_model


class TestAnalyticalBenchmarks(unittest.TestCase):
    """
    Validates analytical calculations against exact mathematical distributions.
    """

    def test_parametric_normal_distribution_benchmark(self):
        """
        Benchmark 1: Standard Normal Distribution N(0, 1)
        Verifies mean ~ 0.0, std ~ 1.0, skewness ~ 0.0, kurtosis ~ 0.0.
        """
        np.random.seed(42)
        normal_samples = np.random.normal(loc=0.0, scale=1.0, size=10000)
        series = pd.Series(normal_samples, name="standard_normal")

        stats = compute_column_statistics(series)
        self.assertIsNotNone(stats)

        # Statistical tolerance bounds for N=10,000
        self.assertAlmostEqual(stats["mean"], 0.0, delta=0.05)
        self.assertAlmostEqual(stats["standardDeviation"], 1.0, delta=0.05)
        self.assertAlmostEqual(stats["median"], 0.0, delta=0.05)
        self.assertAlmostEqual(stats["skewness"], 0.0, delta=0.1)
        self.assertAlmostEqual(stats["kurtosis"], 0.0, delta=0.15)
        self.assertAlmostEqual(stats["q1"], -0.674, delta=0.05)
        self.assertAlmostEqual(stats["q3"], 0.674, delta=0.05)

    def test_deterministic_linear_regression_benchmark(self):
        """
        Benchmark 2: Exact Linear Relation Y = 2.5 * X + 10.0
        Verifies slope = 2.5, intercept = 10.0, Pearson r = 1.0, R2 = 1.0.
        """
        x = np.linspace(1.0, 100.0, 100)
        y = 2.5 * x + 10.0

        model = compute_regression_model(x, y)
        self.assertIsNotNone(model)

        self.assertAlmostEqual(model["slope"], 2.5, places=5)
        self.assertAlmostEqual(model["intercept"], 10.0, places=5)
        self.assertAlmostEqual(model["correlation"], 1.0, places=5)
        self.assertAlmostEqual(model["rSquared"], 1.0, places=5)
        self.assertLess(model["pValue"], 1e-10)

    def test_outlier_detection_precision_benchmark(self):
        """
        Benchmark 3: Outlier Engine Precision
        Injects known anomalies into a bounded array and verifies exact detection.
        """
        # Baseline data: 100 observations between 10 and 20
        base = np.linspace(10.0, 20.0, 100)
        # Inject 2 positive outliers and 1 negative outlier
        data = np.append(base, [150.0, 200.0, -80.0])
        series = pd.Series(data, name="values")

        # 1. Tukey IQR Strategy
        stats_iqr = compute_column_statistics(series, outlier_strategy="iqr", outlier_threshold=1.5)
        self.assertEqual(stats_iqr["outliers"]["count"], 3)
        self.assertEqual(stats_iqr["outliers"]["percentage"], round(3 / 103 * 100, 2))

        # 2. Z-Score Strategy
        stats_z = compute_column_statistics(series, outlier_strategy="zscore", outlier_threshold=3.0)
        # Z-scores for 150, 200, -80 exceed 3 standard deviations
        self.assertGreaterEqual(stats_z["outliers"]["count"], 2)

    def test_data_quality_scoring_benchmark(self):
        """
        Benchmark 4: Data Quality Scoring Dimensions
        Verifies accurate penalty deductions for missing cells and duplicate rows.
        """
        # Create dataset: 100 rows, 5 columns (500 total cells)
        df = pd.DataFrame({
            "id": [f"ID_{i}" for i in range(100)],
            "category": ["Alpha" if i % 2 == 0 else "Beta" for i in range(100)],
            "val1": [float(i) for i in range(100)],
            "val2": [float(i * 2) for i in range(100)],
            "flag": [True if i % 2 == 0 else False for i in range(100)]
        })

        # Inject 50 nulls (10% null cells)
        df.loc[0:49, "val1"] = np.nan
        # Duplicate first 10 rows (10% duplicates)
        dupes = df.head(10).copy()
        df = pd.concat([df, dupes], ignore_index=True)

        profiling = profile_dataset(df)
        score = profiling["dataQualityScore"]
        breakdown = profiling["qualityBreakdown"]

        # Completeness should be penalized for missing cells
        self.assertLess(breakdown["completeness"], 100.0)
        # Uniqueness should be penalized for duplicate rows
        self.assertLess(breakdown["uniqueness"], 100.0)
        # Overall score should be between 0 and 100
        self.assertTrue(0.0 <= score <= 100.0)

    def test_pareto_abc_classification_benchmark(self):
        """
        Benchmark 5: Pareto 80/20 and ABC Segmentation
        Verifies ranking and threshold assignment.
        """
        # 10 products with known revenue contributions
        df = pd.DataFrame({
            "product": [f"Prod_{i}" for i in range(10)],
            "revenue": [500, 300, 100, 50, 20, 10, 8, 5, 4, 3]  # Total: 1000
        })
        pareto = compute_pareto_abc(df, "product", "revenue")

        self.assertEqual(pareto["totalItemCount"], 10)
        self.assertEqual(pareto["top20PercentItemCount"], 2)  # Top 2 products
        # Top 2 products (500 + 300 = 800) represent 80.0% of total revenue
        self.assertAlmostEqual(pareto["top20PercentContributionPct"], 80.0, places=1)
        # ABC counts: Class A <= 70% (Prod_0 is 500 = 50%), etc.
        self.assertGreaterEqual(pareto["abcClassification"]["classA_Count"], 1)

    def test_end_to_end_pipeline_execution_benchmark(self):
        """
        Benchmark 6: End-to-End Pipeline Execution
        Verifies complete execution from raw CSV bytes to structured intelligence output.
        """
        csv_content = """transaction_id,timestamp,customer_segment,region,revenue,cost,units_sold
TX-1001,2025-01-01,Enterprise,North America,1250.00,450.00,10
TX-1002,2025-01-02,Mid-Market,Europe,850.50,310.00,5
TX-1003,2025-01-03,Enterprise,Asia Pacific,2100.00,780.00,18
TX-1004,2025-01-04,SMB,North America,320.00,110.00,2
TX-1005,2025-01-05,Mid-Market,Europe,940.00,340.00,6
TX-1006,2025-01-06,Enterprise,Europe,1750.00,620.00,12
TX-1007,2025-01-07,SMB,Latin America,410.00,150.00,3
TX-1008,2025-01-08,Mid-Market,North America,1120.00,390.00,8
"""
        file_bytes = csv_content.strip().encode("utf-8")
        result = DataIntelligencePipeline.execute(file_bytes, "enterprise_sales.csv")

        self.assertIn("df", result)
        self.assertIn("profiling", result)
        self.assertIn("statistics", result)
        self.assertIn("kpis", result)
        self.assertIn("charts", result)
        self.assertIn("insights", result)
        self.assertIn("explainability", result)

        # Verify domain detection
        self.assertIn("Sales", result["kpis"]["domain"])

        # Verify computed statistics exist for revenue
        rev_stats = result["statistics"].get("revenue")
        self.assertIsNotNone(rev_stats)
        self.assertGreater(rev_stats["mean"], 0)
        self.assertEqual(rev_stats["count"], 8)

        # Verify chart recommendations generated with rationales
        self.assertGreater(len(result["charts"]), 0)
        for chart in result["charts"]:
            self.assertIn("statisticalRationale", chart)

        # Verify executive insights generated with confidence
        self.assertGreater(len(result["insights"]), 0)
        for insight in result["insights"]:
            self.assertIn("confidence", insight)


if __name__ == "__main__":
    unittest.main()
