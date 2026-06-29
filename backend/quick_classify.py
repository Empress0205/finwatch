"""
Emergency classifier — processes all unsummarized articles using keyword rules.
No API calls, no Groq needed. Run from backend/:
    python quick_classify.py
"""
import sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from app.db.connection import connect_db
from app.db.articles import update_article_summary
from ai.classification.classifier import classify_by_keywords

def run():
    conn = connect_db()
    rows = conn.execute(
        "SELECT id, title, content FROM articles WHERE summary IS NULL"
    ).fetchall()
    conn.close()

    total = len(rows)
    if total == 0:
        print("Nothing to process.")
        return

    print(f"Processing {total} articles with keyword classifier...")
    for i, (article_id, title, content) in enumerate(rows, 1):
        result = classify_by_keywords(title or "", content or "")
        update_article_summary(
            article_id=article_id,
            content=content,
            summary=result["summary"],
            severity_level=result["severity_level"],
            risk_category=result["risk_category"],
            confidence_score=result["confidence_score"],
            tags=result["tags"],
            tanzania_relevance=result["tanzania_relevance"],
            africa_relevance=result["africa_relevance"],
            transmission_channel=result["transmission_channel"],
            sentiment=result["sentiment"],
        )
        if i % 50 == 0 or i == total:
            print(f"  {i}/{total} done")

    print("All done. Refresh the dashboard.")

if __name__ == "__main__":
    run()
