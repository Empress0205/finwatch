"""
End-to-end pipeline test:
1. Fetch articles with summaries but no risk classification
2. Run keyword classifier on them
3. Save results to DB
4. Verify via API
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

import requests
from app.db.connection import connect_db
from app.db.articles import update_article_summary
from ai.classification.classifier import classify_by_keywords

API = "http://localhost:8000"


def reclassify_sample():
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, title, link, summary, content
        FROM articles
        WHERE summary IS NOT NULL AND summary != ''
          AND (confidence_score = 0 OR confidence_score IS NULL)
        LIMIT 5
    """)
    rows = cursor.fetchall()
    conn.close()

    if not rows:
        print("No articles to reclassify.")
        return

    print(f"Reclassifying {len(rows)} articles...\n")
    for art_id, title, link, summary, content in rows:
        text   = content or summary or ""
        result = classify_by_keywords(title, text)
        update_article_summary(
            article_id=art_id,
            content=content,
            summary=summary,
            severity_level=result["severity_level"],
            risk_category=result["risk_category"],
            confidence_score=result["confidence_score"],
            tags=result["tags"],
            tanzania_relevance=result["tanzania_relevance"],
            transmission_channel=result["transmission_channel"],
        )
        print(f"[{art_id}] {title[:55]}")
        print(f"     >> {result['severity_level'].upper()} | {result['risk_category']} | "
              f"TZ={result['tanzania_relevance']}%")
    print()


def verify_via_api():
    print("=== Verifying via API ===")
    stats = requests.get(f"{API}/dashboard/stats").json()
    print(f"Total articles:  {stats['total_articles']}")
    print(f"Critical count:  {stats['critical_count']}")
    print(f"High risk count: {stats['high_risk_count']}")
    print(f"Top risk cat:    {stats['top_risk_category']}")

    print()
    for cat in requests.get(f"{API}/risk-scores").json()["risk_scores"]:
        print(f"  {cat['name']:18} score={cat['score']:3} articles={cat['article_count']}")

    print()
    alerts = requests.get(f"{API}/alerts?limit=3").json()["alerts"]
    print(f"High/Critical alerts: {len(alerts)}")
    for a in alerts[:3]:
        print(f"  [{a['severity_level'].upper()}] {a['title'][:55]}")


if __name__ == "__main__":
    reclassify_sample()
    verify_via_api()
