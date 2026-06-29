import json
import requests
from app.config.settings import OLLAMA_URL, MODEL_NAME
from ai.summarization.parser import parse_llm_json


def call_ollama(prompt: str) -> dict | None:
    """Call local Ollama. Returns parsed dict or None."""
    try:
        response = requests.post(
            OLLAMA_URL,
            json={"model": MODEL_NAME, "prompt": prompt, "stream": False},
            timeout=120,
        )
        response.raise_for_status()
        raw    = response.json()["response"]
        result = parse_llm_json(raw)
        print(f"  Ollama: [{result['severity_level'].upper()}] {result['risk_category']} "
              f"| conf={result['confidence_score']}")
        return result
    except requests.exceptions.ConnectionError:
        print("  Ollama offline")
    except (json.JSONDecodeError, KeyError) as e:
        print(f"  Ollama malformed JSON: {e}")
    except Exception as e:
        print(f"  Ollama error: {e}")
    return None


def call_ollama_text(prompt: str) -> str:
    """Call Ollama for plain-text response (used by report generator)."""
    try:
        r = requests.post(
            OLLAMA_URL,
            json={"model": MODEL_NAME, "prompt": prompt, "stream": False},
            timeout=120,
        )
        r.raise_for_status()
        return r.json()["response"].strip()
    except Exception as e:
        print(f"  Ollama failed: {e}")
        return ""
