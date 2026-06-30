"""
Article summarization pipeline.
Entry point for the processor service: python -m ai.summarization.pipeline
"""
import sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

import time

from ai.summarization.prompts import ANALYSIS_PROMPT
from ai.summarization.groq_client import call_groq
from ai.summarization.ollama_client import call_ollama
from ai.classification.classifier import classify_by_keywords
from collectors.websites.extractor import resolve_google_news_link, extract_article_text
from app.db.articles import get_unsummarized_articles, update_article_summary


_GARBAGE = ("URL Source:", "consent.google.com", "Title: http", "just a moment")


def _is_real_content(text: str) -> bool:
    if not text or len(text.strip()) < 80:
        return False
    return not any(marker.lower() in text.lower() for marker in _GARBAGE)


def summarize_article(article_text: str, title: str = "") -> dict | None:
    """
    Groq → Ollama → keyword classifier fallback chain.
    Skips LLM calls when content is garbage or too short.
    """
    if not _is_real_content(article_text):
        print("  No real content — using keyword classifier")
        return classify_by_keywords(title, article_text or "")

    prompt = ANALYSIS_PROMPT.format(article_text=article_text[:4000])

    result = call_groq(prompt)
    if result:
        return result

    print("  Falling back to Ollama...")
    result = call_ollama(prompt)
    if result:
        return result

    print("  Both LLMs failed — using keyword classifier")
    return classify_by_keywords(title, article_text)


def process_articles():
    articles = get_unsummarized_articles(limit=50)
    if not articles:
        print("No new articles to summarize.")
        return

    for article_id, title, link in articles:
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
            content=content,
            summary=result["summary"],
            severity_level=result.get("severity_level"),
            risk_category=result.get("risk_category"),
            confidence_score=result.get("confidence_score"),
            tags=result.get("tags"),
            tanzania_relevance=result.get("tanzania_relevance"),
            africa_relevance=result.get("africa_relevance"),
            transmission_channel=result.get("transmission_channel"),
            sentiment=result.get("sentiment"),
        )
        print(f"  Saved: [{result.get('severity_level','?').upper()}] "
              f"{result.get('risk_category','?')} — {title}")


if __name__ == "__main__":
    print("Summarization service started...")
    while True:
        process_articles()
        time.sleep(2)
