"""
Article summarization pipeline.
Entry point for the processor service: python -m ai.summarization.pipeline
"""
import sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

import time

from ai.summarization.prompts import ANALYSIS_PROMPT
from ai.summarization.groq_client import call_groq
from ai.summarization.gemini_client import call_gemini
from ai.summarization.ollama_client import call_ollama
from ai.summarization.policy import apply_risk_policy
from ai.classification.classifier import classify_by_keywords
from collectors.websites.extractor import resolve_google_news_link, extract_article_text
from app.db.articles import get_unsummarized_articles, get_fallback_classified_articles, update_article_summary

# Pause between AI calls when working through a batch, so a burst of
# reprocessing (e.g. a bulk reset) doesn't trip rate limits on Groq/Gemini.
_BATCH_PACING_SECONDS = 1.5


_GARBAGE = ("URL Source:", "consent.google.com", "Title: http", "just a moment")

# Academic/publication front-matter titles (common in IMF eLibrary RSS entries)
# that are real, well-formed text but not news articles — never risk-worthy.
_BOILERPLATE_TITLES = (
    "front matter", "back matter", "table of contents", "editorial board",
    "author index", "list of figures", "list of tables", "list of abbreviations",
    "copyright page", "title page",
)


def _is_real_content(text: str) -> bool:
    if not text or len(text.strip()) < 80:
        return False
    return not any(marker.lower() in text.lower() for marker in _GARBAGE)


def _is_boilerplate_title(title: str) -> bool:
    t = (title or "").strip().lower()
    return any(t.startswith(p) for p in _BOILERPLATE_TITLES)


def _non_article_result(title: str) -> dict:
    """Fixed low-relevance result for non-article entries — skips both LLM and keyword classifier."""
    return {
        "summary":              title,
        "key_insights":         [],
        "economic_impact":      "",
        "statistics":           [],
        "severity_level":       "info",
        "risk_category":        "Macro",
        "confidence_score":     0,
        "tags":                 [],
        "tanzania_relevance":   0,
        "africa_relevance":     0,
        "transmission_channel": "",
        "sentiment":            "neutral",
    }


def _finalize(result: dict, *, extraction_failed: bool, used_fallback: bool) -> dict:
    """Tag provenance and run the deterministic risk policy — the single choke
    point every classification result passes through before it is returned."""
    result["extraction_failed"] = extraction_failed
    result["used_fallback_classifier"] = used_fallback
    return apply_risk_policy(result)


def summarize_article(article_text: str, title: str = "") -> dict | None:
    """
    Groq → Gemini → Ollama → keyword classifier fallback chain.
    Skips AI calls when content is garbage, too short, or not a real article.

    Every returned dict includes:
    - "extraction_failed": True only when scraping genuinely produced nothing
      usable (so the UI can tell "this source can't be scraped" apart from
      "not yet analyzed" or "processed with real content").
    - "used_fallback_classifier": True only when real content existed but
      every AI service failed to process it, so the crude keyword classifier
      had to stand in (so the UI can flag these as needing a second look,
      and the scheduler can retry them later).
    """
    if _is_boilerplate_title(title):
        print("  Boilerplate/non-article title — skipping classification")
        return _finalize(_non_article_result(title),
                         extraction_failed=False, used_fallback=False)

    if not _is_real_content(article_text):
        print("  No real content — using keyword classifier")
        # Don't hand the garbage/failed-fetch text to the classifier — it would
        # just get truncated into the summary. Title-only fallback instead.
        return _finalize(classify_by_keywords(title, ""),
                         extraction_failed=True, used_fallback=False)

    prompt = ANALYSIS_PROMPT.format(article_text=article_text[:4000])

    result = call_groq(prompt)
    if result:
        return _finalize(result, extraction_failed=False, used_fallback=False)

    print("  Groq failed — trying Gemini...")
    result = call_gemini(prompt)
    if result:
        return _finalize(result, extraction_failed=False, used_fallback=False)

    print("  Falling back to Ollama...")
    result = call_ollama(prompt)
    if result:
        return _finalize(result, extraction_failed=False, used_fallback=False)

    print("  All AI services failed — using keyword classifier")
    return _finalize(classify_by_keywords(title, article_text),
                     extraction_failed=False, used_fallback=True)


def process_articles():
    # New articles first, then a small batch of previously fallback-classified
    # ones for a retry — most AI failures are transient, so revisiting these
    # periodically usually replaces the crude keyword classification with a
    # real one within a day or two.
    articles = get_unsummarized_articles(limit=50)
    retry_articles = get_fallback_classified_articles(limit=10)
    if not articles and not retry_articles:
        print("No new articles to summarize.")
        return

    for article_id, title, link in [*articles, *retry_articles]:
        print(f"\nProcessing: {title}")

        real_link = resolve_google_news_link(link)
        content   = extract_article_text(real_link)

        if not content:
            print("  No content — classifying by title only")

        result = summarize_article(content or "", title=title)
        if not result:
            print("  Skipping (analysis failed):", title)
            continue

        update_article_summary(
            article_id=article_id,
            summary=result["summary"],
            severity_level=result.get("severity_level"),
            risk_category=result.get("risk_category"),
            confidence_score=result.get("confidence_score"),
            tags=result.get("tags"),
            tanzania_relevance=result.get("tanzania_relevance"),
            africa_relevance=result.get("africa_relevance"),
            transmission_channel=result.get("transmission_channel"),
            sentiment=result.get("sentiment"),
            key_insights=result.get("key_insights"),
            economic_impact=result.get("economic_impact"),
            extraction_failed=result.get("extraction_failed", False),
            used_fallback_classifier=result.get("used_fallback_classifier", False),
        )
        time.sleep(_BATCH_PACING_SECONDS)
        print(f"  Saved: [{result.get('severity_level','?').upper()}] "
              f"{result.get('risk_category','?')} — {title}")


if __name__ == "__main__":
    print("Summarization service started...")
    while True:
        process_articles()
        time.sleep(2)
