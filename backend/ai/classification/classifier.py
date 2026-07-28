_ECONOMIC_TERMS = [
    "economy", "economic", "gdp", "inflation", "cpi", "price", "prices",
    "bank", "banking", "npl", "credit", "loan", "lending", "liquidity",
    "exchange rate", "forex", "fx", "currency", "shilling", "tzs", "dollar",
    "monetary", "interest rate", "fiscal", "budget", "debt", "bond",
    "trade", "export", "import", "tariff", "current account", "balance of payment",
    "investment", "investor", "market", "stock", "shares", "revenue", "tax",
    "oil", "fuel", "gas", "energy", "gold", "commodity", "mining", "remittance",
    "imf", "world bank", "afdb", "central bank", "reserves",
    "jobs", "employment", "unemployment", "wage", "salary", "pension",
    "manufacturing", "factory", "industry", "output", "recession", "subsidy",
    "housing", "cost of living", "growth", "productivity",
]


def classify_by_keywords(title: str, content: str) -> dict:
    """Rule-based classifier — fallback when both LLMs are unavailable."""
    text = (title + " " + content).lower()

    # Economic-substance gate: without any economic vocabulary this is not a
    # financial risk, whatever severity words appear (policy forces it to info).
    is_economic = any(w in text for w in _ECONOMIC_TERMS)

    if any(w in text for w in ["exchange rate", "forex", "fx", "dollar", "usd",
                                "tzs", "shilling", "currency", "depreciation",
                                "appreciation", "devaluation"]):
        category = "FX Risk"
    elif any(w in text for w in ["bank", "npl", "non-performing", "credit",
                                  "lending", "loan", "liquidity ratio", "capital"]):
        category = "Banking"
    elif any(w in text for w in ["inflation", "cpi", "consumer price", "oil",
                                  "fuel", "energy", "price level", "cost of living"]):
        category = "Inflation"
    elif any(w in text for w in ["liquidity", "interbank", "money market",
                                  "repo", "overnight rate", "cash shortage"]):
        category = "Liquidity"
    elif any(w in text for w in ["export", "import", "trade balance", "current account",
                                  "balance of payment", "current account deficit"]):
        category = "External Sector"
    else:
        category = "Macro"

    # The keyword fallback is a crude last resort, so it is never allowed to
    # raise the top "critical" alarm on its own — the strongest it may assert is
    # "high", and the risk policy tempers that further by sentiment/confidence.
    if any(w in text for w in ["crisis", "collapse", "emergency", "critical",
                                 "severe", "crash", "default", "contagion"]):
        severity = "high"
    elif any(w in text for w in ["warning", "risk", "concern", "threat", "pressure",
                                   "surge", "spike", "escalate", "worsen"]):
        severity = "high"
    elif any(w in text for w in ["increase", "rise", "grow", "decline", "fall",
                                   "drop", "tighten", "ease"]):
        severity = "medium"
    else:
        severity = "low"

    tz_words = ["tanzania", "bot", "bank of tanzania", "tanzanian", "dar es salaam", "tzs", "dodoma"]
    ea_words = ["east africa", "eac", "kenya", "uganda", "rwanda", "east african community",
                "burundi", "south sudan", "drc", "congo"]
    if any(w in text for w in tz_words):
        relevance = 90
    elif any(w in text for w in ea_words):
        relevance = 60
    else:
        relevance = 30

    # Africa relevance — broad continent scope
    africa_inst_words = [
        "african union", "au summit", "african development bank", "afdb",
        "pan-african", "comesa", "sadc", "ecowas", "sub-saharan", "african continent",
    ]
    africa_country_words = [
        "nigeria", "ghana", "south africa", "ethiopia", "egypt", "morocco",
        "senegal", "cameroon", "ivory coast", "cote d'ivoire", "mozambique",
        "zambia", "zimbabwe", "angola", "botswana", "namibia", "malawi",
        "mauritius", "seychelles", "somalia", "eritrea", "djibouti",
        "tunisia", "algeria", "libya", "west africa", "southern africa",
        "central africa", "north africa", "horn of africa",
    ]
    if any(w in text for w in africa_inst_words):
        africa_relevance = 90
    elif any(w in text for w in africa_country_words):
        africa_relevance = 70
    elif any(w in text for w in ea_words + tz_words):
        africa_relevance = 60
    else:
        africa_relevance = 20

    # Guardrail: the keyword classifier is a crude last resort. It must never
    # raise a critical/high alarm on an article that isn't even about the
    # Tanzanian/African economy — those false alarms are exactly what polluted
    # the risk view. If it's off-topic, cap the severity.
    if relevance < 40 and africa_relevance < 50 and severity in ("critical", "high"):
        severity = "medium"

    tag_map = {
        "FX":             ["exchange rate", "fx", "forex", "dollar", "currency", "tzs"],
        "Inflation":      ["inflation", "cpi", "price"],
        "Banking":        ["bank", "npl", "loan"],
        "Oil":            ["oil", "fuel", "energy", "opec"],
        "Trade":          ["trade", "export", "import"],
        "Gold":           ["gold"],
        "Tanzania":       ["tanzania", "tanzanian", "tzs"],
        "IMF":            ["imf", "international monetary fund"],
        "Monetary Policy":["monetary policy", "interest rate", "benchmark rate"],
        "EAC":            ["east africa", "eac", "kenya", "uganda"],
    }
    tags = [tag for tag, kws in tag_map.items() if any(w in text for w in kws)]

    positive_words = ["growth", "recovery", "surplus", "stable", "stability", "improved",
                      "strong", "gain", "increase", "expansion", "positive", "boost",
                      "upgrade", "success", "resilient", "outperform"]
    negative_words = ["crisis", "collapse", "risk", "threat", "decline", "loss", "warning",
                      "inflation", "deficit", "default", "contagion", "crash", "fall",
                      "worsen", "pressure", "emergency", "severe", "contraction"]
    pos_hits = sum(1 for w in positive_words if w in text)
    neg_hits = sum(1 for w in negative_words if w in text)
    if neg_hits > pos_hits:
        sentiment = "negative"
    elif pos_hits > neg_hits:
        sentiment = "positive"
    else:
        sentiment = "neutral"

    # Confidence reflects how strongly the keywords matched, not a fixed value.
    # Tanzania/EAC direct hit + multiple severity signals = higher confidence.
    severity_word_count = sum(1 for w in [
        "crisis", "collapse", "emergency", "critical", "severe", "crash",
        "default", "contagion", "warning", "risk", "concern", "threat",
        "pressure", "surge", "spike", "escalate", "worsen",
    ] if w in text)
    if relevance >= 90 and severity_word_count >= 2:
        confidence = 62
    elif relevance >= 90 or (relevance >= 60 and severity_word_count >= 1):
        confidence = 50
    elif severity_word_count >= 2:
        confidence = 42
    else:
        confidence = 30

    return {
        "is_economic":          is_economic,
        "summary":              (content[:400].rsplit(" ", 1)[0].strip() + "…" if len(content) > 400 else content.strip()) if content else title,
        "key_insights":         [],
        "economic_impact":      "",
        "statistics":           [],
        "severity_level":       severity,
        "risk_category":        category,
        "confidence_score":     confidence,
        "tags":                 tags,
        "tanzania_relevance":   relevance,
        "africa_relevance":     africa_relevance,
        "transmission_channel": "",
        "sentiment":            sentiment,
    }
