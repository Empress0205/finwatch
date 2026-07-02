import requests
from app.config.settings import GEMINI_API_KEY
from ai.summarization.parser import parse_llm_json
from ai.summarization.prompts import SYSTEM_PROMPT

_BASE = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"


def call_gemini(prompt: str) -> dict | None:
    """Call Gemini with JSON mode, as a second AI opinion when Groq fails.
    Returns parsed dict or None."""
    if not GEMINI_API_KEY:
        return None
    try:
        response = requests.post(
            f"{_BASE}?key={GEMINI_API_KEY}",
            json={
                "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "temperature": 0.1,
                    "maxOutputTokens": 1500,
                    "responseMimeType": "application/json",
                },
            },
            timeout=30,
        )
        response.raise_for_status()
        raw    = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        result = parse_llm_json(raw)
        print(f"  Gemini: [{result['severity_level'].upper()}] {result['risk_category']}")
        return result
    except requests.exceptions.HTTPError as e:
        print(f"  Gemini HTTP error: {e}")
    except (KeyError, IndexError) as e:
        print(f"  Gemini malformed response: {e}")
    except Exception as e:
        print(f"  Gemini error: {e}")
    return None


def call_gemini_text(prompt: str) -> str:
    """Call Gemini 1.5 Flash for plain-text response. Returns empty string on failure."""
    if not GEMINI_API_KEY:
        return ""
    try:
        r = requests.post(
            f"{_BASE}?key={GEMINI_API_KEY}",
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "temperature": 0.3,
                    "maxOutputTokens": 1000,
                },
            },
            timeout=30,
        )
        r.raise_for_status()
        return r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
    except Exception as e:
        print(f"  Gemini error: {e}")
        return ""
