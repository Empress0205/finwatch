from app.config.settings import RISK_CATEGORIES

SYSTEM_PROMPT = "You are a senior economic analyst specializing in East African financial markets and the Bank of Tanzania. You produce structured risk assessments for BoT policymakers. Be precise, conservative, and evidence-based."

# Example values shown in the JSON schema below. Kept as named constants so
# parser.py can detect an LLM echoing them back verbatim instead of generating
# real content.
PLACEHOLDER_SUMMARY = "3-5 sentence factual summary"
PLACEHOLDER_CHANNEL = "e.g. Oil Price → Import Costs → CPI → Consumer Spending"

_ANALYSIS_PROMPT_TEMPLATE = """Analyze the following article and return ONLY a valid JSON object — no markdown, no explanation, no text before or after.

{{
  "is_economic": true,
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

ECONOMIC SUBSTANCE — decide this FIRST, and set "is_economic" accordingly.
"is_economic" is true ONLY when the article's core subject is the economy, financial
system, markets, trade, currency, banking, prices/inflation, public finances, debt,
investment, commodities-as-economic-news, or monetary policy. It is false when the core
subject is health/disease, sports, crime, accidents, natural disasters, weather,
security/conflict, politics without economic policy, culture, entertainment,
human-interest, or general infrastructure — EVEN IF the article mentions a country, a
money figure, or the word "risk". When "is_economic" is false, set severity_level to
"info" and keep tanzania_relevance and africa_relevance low (0-29). Never invent an
economic angle the article itself does not make.

SCOPE — this is a FINANCIAL AND ECONOMIC risk assessment, not a general news summary.
Being about Tanzania or Africa is NOT by itself enough for high relevance or severity — the
content must concern the economy, financial system, trade, currency, banking, prices,
government finances, or monetary policy. Articles that mention Tanzania/Africa but are about
unrelated topics (sports, entertainment, road-safety tech, healthcare delivery, general
infrastructure, culture, etc.) must be scored LOW on tanzania_relevance/africa_relevance
(0-29) and severity_level "info", regardless of how prominently the country/continent is
mentioned. Do not manufacture an economic angle that the article itself does not make.

SEVERITY — pick ONE:
- critical: Immediate systemic crisis, requires urgent BoT action
- high: Significant threat, elevated risk, warrants close monitoring
- medium: Notable development, moderate risk
- low: Positive or minor news, minimal risk
- info: Informational only, no risk implication — including any article with no real
  financial/economic substance regardless of topic prominence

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

TANZANIA RELEVANCE (0-100) — degree of relevance to Tanzania's ECONOMY/FINANCIAL SYSTEM specifically:
- 90-100: Directly about Tanzania's economy/finances, or explicitly mentions TZS/BoT/inflation/trade/banking in a Tanzania context
- 60-89: About East Africa's economy or Tanzania's direct trading partners' economies
- 30-59: Emerging-market economic news that affects Tanzania indirectly — this INCLUDES
  news centred on another single country's domestic economy (e.g. South Africa, Nigeria,
  Egypt, Kenya, Zimbabwe, Ghana) with no direct Tanzania linkage; score those on
  africa_relevance, NOT here
- 0-29: Global economic news with very indirect Tanzania exposure, OR any Tanzania-related
  article with no financial/economic substance (e.g. sports, entertainment, road-safety tech,
  healthcare delivery, general infrastructure, culture)

AFRICA RELEVANCE (0-100) — degree of relevance to the African continent's ECONOMY/FINANCIAL SYSTEM specifically:
- 80-100: About the African continent's economy broadly — African Union, AfDB, COMESA, SADC, ECOWAS, pan-African economic policy
- 60-79: About East Africa's economy or a specific African sub-region's economy (West, Southern, North, Horn of Africa)
- 30-59: Mentions multiple African countries or African emerging-market economic themes
- 0-29: Global news with minimal or no Africa-specific economic content, OR any Africa-related
  article with no financial/economic substance

ARTICLE:
{article_text}"""

ANALYSIS_PROMPT = _ANALYSIS_PROMPT_TEMPLATE % (PLACEHOLDER_SUMMARY, PLACEHOLDER_CHANNEL)
