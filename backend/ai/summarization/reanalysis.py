"""
Backlog re-analysis: re-score an already-summarised article through the CURRENT
prompt + risk policy, without re-scraping the original source.

Older rows were classified before the economic-substance gate and the
deterministic risk policy existed, so they still carry inflated/mislabelled
severities. This feeds each article's stored summary back through the live
classification path and returns the corrected LABELS only — the summary text
itself is left untouched (re-summarising a summary would only degrade it).

Returns None when every LLM is unavailable, so a transient outage never causes a
real label to be overwritten with a fallback guess. The caller simply skips the
row; a later run picks it up.
"""
from ai.summarization.prompts import ANALYSIS_PROMPT
from ai.summarization.groq_client import call_groq
from ai.summarization.gemini_client import call_gemini
from ai.summarization.policy import apply_risk_policy

# A summary shorter than this carries too little signal to re-judge reliably.
_MIN_TEXT = 40

_LABEL_FIELDS = (
    "severity_level", "risk_category", "tanzania_relevance",
    "africa_relevance", "sentiment", "confidence_score",
)


def reclassify_from_summary(title: str, summary: str) -> dict | None:
    """Re-score `summary` and return only the risk-label fields, or None if no
    LLM could process it. Runs the same prompt + policy as fresh articles."""
    text = (summary or "").strip()
    if len(text) < _MIN_TEXT:
        return None

    prompt = ANALYSIS_PROMPT.format(article_text=text[:4000])
    result = call_groq(prompt) or call_gemini(prompt)
    if not result:
        return None

    result = apply_risk_policy(result)
    return {field: result.get(field) for field in _LABEL_FIELDS}
