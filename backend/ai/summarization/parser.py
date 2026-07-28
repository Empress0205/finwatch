import json
from app.config.settings import RISK_CATEGORIES
from ai.summarization.prompts import PLACEHOLDER_SUMMARY


def parse_llm_json(raw: str) -> dict:
    """Strip markdown fences, parse JSON, and coerce/validate all fields."""
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
        raw = raw.strip()

    result = json.loads(raw)

    result.setdefault("is_economic",          True)
    result.setdefault("summary",              "")
    result.setdefault("key_insights",         [])
    result.setdefault("economic_impact",      "")
    result.setdefault("statistics",           [])
    result.setdefault("severity_level",       "info")
    result.setdefault("risk_category",        "Macro")
    result.setdefault("confidence_score",     50)
    result.setdefault("tags",                 [])
    result.setdefault("tanzania_relevance",   30)
    result.setdefault("africa_relevance",     20)
    result.setdefault("transmission_channel", "")
    result.setdefault("sentiment",            "neutral")

    if not isinstance(result["is_economic"], bool):
        v = result["is_economic"]
        if isinstance(v, str):
            result["is_economic"] = v.strip().lower() not in ("false", "no", "0", "")
        else:
            result["is_economic"] = bool(v)

    if not isinstance(result["summary"], str):
        result["summary"] = str(result["summary"]) if result["summary"] else ""
    if result["summary"].strip().startswith(PLACEHOLDER_SUMMARY):
        # Catches both a full echo of the placeholder and a partial echo where
        # the model kept the placeholder phrase but appended more after it.
        raise ValueError("LLM echoed the prompt's placeholder summary instead of generating one")

    if not isinstance(result["severity_level"], str):
        result["severity_level"] = "info"
    if result["severity_level"] not in ("critical", "high", "medium", "low", "info"):
        result["severity_level"] = "info"

    if not isinstance(result["risk_category"], str):
        result["risk_category"] = "Macro"
    else:
        raw_cat = result["risk_category"].split("|")[0].strip()
        if raw_cat in RISK_CATEGORIES:
            result["risk_category"] = raw_cat
        else:
            lower = raw_cat.lower()
            result["risk_category"] = next(
                (c for c in RISK_CATEGORIES if c.lower() in lower or lower in c.lower()),
                "Macro",
            )

    if not isinstance(result["transmission_channel"], str):
        result["transmission_channel"] = ""
    elif result["transmission_channel"].strip().lower().startswith("e.g."):
        # Catches both a full echo of the placeholder and a partial echo where
        # the model kept the "e.g." framing but customized the rest.
        raise ValueError("LLM echoed the prompt's placeholder transmission_channel prefix instead of generating one")

    if not isinstance(result["tags"], list):
        result["tags"] = []

    if not isinstance(result["sentiment"], str):
        result["sentiment"] = "neutral"
    if result["sentiment"] not in ("positive", "neutral", "negative"):
        result["sentiment"] = "neutral"

    try:
        result["confidence_score"] = max(0, min(100, int(result["confidence_score"])))
    except (TypeError, ValueError):
        result["confidence_score"] = 50

    try:
        result["tanzania_relevance"] = max(0, min(100, int(result["tanzania_relevance"])))
    except (TypeError, ValueError):
        result["tanzania_relevance"] = 30

    try:
        result["africa_relevance"] = max(0, min(100, int(result["africa_relevance"])))
    except (TypeError, ValueError):
        result["africa_relevance"] = 20

    return result
