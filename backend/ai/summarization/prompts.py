from app.config.settings import RISK_CATEGORIES

SYSTEM_PROMPT = "You are a senior economic analyst specializing in East African financial markets and the Bank of Tanzania. You produce structured risk assessments for BoT policymakers. Be precise, conservative, and evidence-based."

# Example values shown in the JSON schema below. Kept as named constants so
# parser.py can detect an LLM echoing them back verbatim instead of generating
# real content.
PLACEHOLDER_SUMMARY = "3-5 sentence factual summary"
PLACEHOLDER_CHANNEL = "e.g. Oil Price → Import Costs → CPI → Consumer Spending"

_ANALYSIS_PROMPT_TEMPLATE = """Analyze the following article and return ONLY a valid JSON object — no markdown, no explanation, no text before or after.

{{
  "summary": "%s",
  "key_insights": ["insight 1", "insight 2", "insight 3"],
  "economic_impact": "One paragraph on economic impact for Tanzania/East Africa",
  "statistics": ["key number 1", "key number 2"],
  "severity_level": "critical|high|medium|low|info",
  "risk_category": "FX Risk|Banking|Inflation|Liquidity|External Sector|Macro|Credit",
  "confidence_score": 0,
  "tags": ["tag1", "tag2"],
  "tanzania_relevance": 0,
  "africa_relevance": 0,
  "transmission_channel": "%s",
  "sentiment": "positive|neutral|negative"
}}

SEVERITY — pick ONE:
- critical: Immediate systemic crisis, requires urgent BoT action
- high: Significant threat, elevated risk, warrants close monitoring
- medium: Notable development, moderate risk
- low: Positive or minor news, minimal risk
- info: Informational only, no risk implication

RISK CATEGORY — pick ONE:
- FX Risk: Foreign exchange, currency, TZS/USD rate, forex reserves
- Banking: Banks, NPLs, credit, capital adequacy, lending
- Inflation: CPI, consumer prices, oil/fuel, cost of living
- Liquidity: Money markets, interbank, repo, overnight rates
- External Sector: Trade balance, exports/imports, current account, BOP
- Macro: GDP, fiscal policy, government debt, broad economic outlook
- Credit: Credit markets, bonds, sovereign debt, spreads

CONFIDENCE SCORE (0-100) — your certainty about the severity and category classification:
- 85-100: Article directly and unambiguously fits the category; risk level is explicitly stated
- 65-84: Article clearly fits the category; risk level is evident but requires some interpretation
- 45-64: Article partially fits the category; some ambiguity in severity or category
- 25-44: Category is inferred; risk signal is weak, indirect, or mixed
- 0-24: Forced classification; article is only tangentially related

SENTIMENT — pick ONE:
- positive: Optimistic tone, reports growth, recovery, stability, or improvement
- neutral: Factual/informational reporting with no clear positive or negative tone
- negative: Pessimistic tone, reports crisis, decline, risk, warning, or loss

TANZANIA RELEVANCE (0-100):
- 90-100: Directly about Tanzania or explicitly mentions TZS/BoT
- 60-89: About East Africa or Tanzania's direct trading partners
- 30-59: Emerging-market news that affects Tanzania indirectly
- 0-29: Global news with very indirect Tanzania exposure

AFRICA RELEVANCE (0-100):
- 80-100: About the African continent broadly — African Union, AfDB, COMESA, SADC, ECOWAS, pan-African policy
- 60-79: About East Africa or a specific African sub-region (West, Southern, North, Horn of Africa)
- 30-59: Mentions multiple African countries or African emerging-market themes
- 0-29: Global news with minimal or no Africa-specific content

ARTICLE:
{article_text}"""

ANALYSIS_PROMPT = _ANALYSIS_PROMPT_TEMPLATE % (PLACEHOLDER_SUMMARY, PLACEHOLDER_CHANNEL)
