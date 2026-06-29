import json
import requests
from app.config.settings import GROQ_API_KEY, GROQ_MODEL, GROQ_URL
from ai.summarization.parser import parse_llm_json
from ai.summarization.prompts import SYSTEM_PROMPT


def call_groq(prompt: str) -> dict | None:
    """Call Groq API with JSON mode. Returns parsed dict or None."""
    if not GROQ_API_KEY:
        return None
    try:
        response = requests.post(
            GROQ_URL,
            headers={
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": GROQ_MODEL,
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user",   "content": prompt},
                ],
                "temperature": 0.1,
                "max_tokens": 1500,
                "response_format": {"type": "json_object"},
            },
            timeout=30,
        )
        response.raise_for_status()
        raw    = response.json()["choices"][0]["message"]["content"]
        result = parse_llm_json(raw)
        print(f"  Groq: [{result['severity_level'].upper()}] {result['risk_category']}")
        return result
    except requests.exceptions.HTTPError as e:
        print(f"  Groq HTTP error: {e}")
    except (json.JSONDecodeError, KeyError) as e:
        print(f"  Groq malformed response: {e}")
    except Exception as e:
        print(f"  Groq error: {e}")
    return None


def call_groq_text(prompt: str) -> str:
    """Call Groq for plain-text response (used by report generator)."""
    if not GROQ_API_KEY:
        return ""
    try:
        r = requests.post(
            GROQ_URL,
            headers={
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": GROQ_MODEL,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.3,
                "max_tokens": 800,
            },
            timeout=30,
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"].strip()
    except Exception as e:
        print(f"  Groq failed: {e}")
        return ""
