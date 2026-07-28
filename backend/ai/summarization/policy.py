"""
Deterministic risk-policy layer.

The classifier (LLM or the keyword fallback) EXTRACTS signals about an article;
this module DECIDES the risk-facing labels from those signals. Keeping the
decision in code means the invariants hold every time, instead of relying on the
model to remember them in prose — e.g. "a non-economic story can never be a
critical financial risk", "good news is not an alarm".

apply_risk_policy() is the single choke point every classification result passes
through before it is stored, so freshly collected articles and backlog
re-analysis are held to exactly the same rules.
"""

_ALARM = ("critical", "high")

# Below this confidence, a classification is too uncertain to raise an alarm.
_MIN_ALARM_CONFIDENCE = 45


def _as_int(value, default=0):
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def apply_risk_policy(result: dict) -> dict:
    """Mutate and return `result`, enforcing the risk invariants.

    Signals read (all optional, with safe defaults so an older prompt or model
    that omits them is never over-suppressed):
      - is_economic (bool, default True): does the article have real financial/
        economic substance? The single most important gate.
      - sentiment (str): direction of the news. Positive/neutral news is not an
        alarm, however dramatic the wording.
      - confidence_score (int): a low-confidence guess may not raise an alarm.
    """
    # Gate 1 — economic substance. No economics → cannot be a financial risk,
    # whatever the topic prominence (Ebola, floods, sport, crime, politics...).
    if result.get("is_economic", True) is False:
        result["severity_level"] = "info"
        result["tanzania_relevance"] = min(_as_int(result.get("tanzania_relevance")), 20)
        result["africa_relevance"] = min(_as_int(result.get("africa_relevance")), 20)
        return result

    # Gate 2 — only genuinely negative, confident classifications may alarm.
    # An alarm (critical/high) means "something is going wrong". Positive and
    # neutral news therefore cap at "medium" — notable and still on the radar,
    # but not an alarm. Note this caps *alarm level*, not *importance*: a
    # substantive but positive story (e.g. a BoT rate decision) stays visible at
    # medium; whether it surfaces at all is decided by relevance, not here.
    if result.get("severity_level") in _ALARM:
        sentiment = result.get("sentiment", "neutral")
        if sentiment in ("positive", "neutral"):
            result["severity_level"] = "medium"
        elif _as_int(result.get("confidence_score"), 50) < _MIN_ALARM_CONFIDENCE:
            # A shaky, low-confidence read must not stand as a top alarm.
            result["severity_level"] = "medium"

    return result
