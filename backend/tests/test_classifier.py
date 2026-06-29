import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from ai.classification.classifier import classify_by_keywords

tests = [
    ("IMF raises concerns over TZS depreciation crisis",
     "The Tanzania shilling collapsed 15% against the dollar amid capital outflows and dollar shortage."),
    ("Oil prices surge 8% on OPEC+ supply cut extension",
     "Brent crude jumped past 92 dollars per barrel raising concerns over imported inflation."),
    ("Bank of Tanzania holds benchmark rate at 5.5%",
     "The monetary policy committee maintained the central bank rate amid controlled inflation."),
    ("Tanzania GDP growth projected at 5.2% for 2025",
     "World Bank forecast positive growth supported by infrastructure spending and tourism."),
    ("Kenya banking stress signals East African contagion risk",
     "Rising non-performing loans and tighter liquidity in Kenya raise flags for cross-border exposure."),
]

for title, content in tests:
    r = classify_by_keywords(title, content)
    print(f"Title:     {title[:60]}")
    print(f"Category:  {r['risk_category']}")
    print(f"Severity:  {r['severity_level']}")
    print(f"Relevance: {r['tanzania_relevance']}%")
    print(f"Tags:      {r['tags']}")
    print()
