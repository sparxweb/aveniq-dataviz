
import pandas as pd


def classify_domain(df: pd.DataFrame, filename: str | None) -> str:
    """
    Heuristics to classify dataset into a business domain based on column names.
    """
    columns = {str(c).lower() for c in df.columns}
    
    finance_keywords = {"revenue", "profit", "cost", "price", "margin", "tax", "ebitda", "cogs", "invoice", "transaction"}
    hr_keywords = {"employee", "salary", "department", "hire_date", "termination", "attrition", "performance", "manager"}
    sales_keywords = {"sales", "customer", "lead", "opportunity", "conversion", "territory", "quota", "deal"}
    logistics_keywords = {"shipping", "freight", "inventory", "warehouse", "delivery", "supplier", "transit"}
    
    if len(finance_keywords.intersection(columns)) >= 2:
        return "Finance"
    if len(hr_keywords.intersection(columns)) >= 2:
        return "Human Resources"
    if len(sales_keywords.intersection(columns)) >= 2:
        return "Sales"
    if len(logistics_keywords.intersection(columns)) >= 2:
        return "Supply Chain"
        
    return "General Analytics"
