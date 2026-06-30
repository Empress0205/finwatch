import requests
from app.config.settings import GEMINI_API_KEY

_BASE = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent"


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
