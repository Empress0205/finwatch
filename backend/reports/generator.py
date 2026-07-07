import sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

import os
import time
import calendar
from datetime import datetime, timedelta, timezone

from app.config.settings import GROQ_API_KEY, REPORTS_DIR
from app.db.articles import get_articles_for_period
from app.db.reports import save_report, report_exists_for_period
from ai.summarization.gemini_client import call_gemini_text
from ai.summarization.groq_client import call_groq_text
from ai.summarization.ollama_client import call_ollama_text
from reports.pdf_builder import generate_pdf
from reports.docx_builder import generate_docx

EAT_OFFSET = timedelta(hours=3)  # UTC+3

SCOPES = ("tanzania", "east_africa", "africa", "global")
SCOPE_LABELS = {
    "tanzania":    "Tanzania",
    "east_africa": "East Africa",
    "africa":      "Africa",
    "global":      "Global",
}


def _eat_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None) + EAT_OFFSET


def _date_range(period_type: str) -> tuple[str, str, str]:
    """Return (date_from, date_to, date_label) for the given period type."""
    today = _eat_now().replace(hour=0, minute=0, second=0, microsecond=0)

    if period_type == "daily":
        start = today - timedelta(days=1)
        end   = start.replace(hour=23, minute=59, second=59)
        label = start.strftime("%d %B %Y")

    elif period_type == "weekly":
        end   = today - timedelta(seconds=1)        # end of yesterday
        start = today - timedelta(days=7)
        label = f"{start.strftime('%d %b')} – {end.strftime('%d %b %Y')}"

    elif period_type == "monthly":
        end   = today - timedelta(seconds=1)
        start = today - timedelta(days=30)
        label = f"{start.strftime('%d %b')} – {end.strftime('%d %b %Y')}"

    else:
        raise ValueError(f"Unknown period_type: {period_type!r}")

    return (
        start.strftime("%Y-%m-%d %H:%M:%S"),
        end.strftime("%Y-%m-%d %H:%M:%S"),
        label,
    )


def build_stats(articles: list) -> dict:
    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
    category_counts: dict = {}
    total_confidence = 0
    sources: set = set()

    for a in articles:
        sev = a.get("severity_level", "info")
        if sev in severity_counts:
            severity_counts[sev] += 1
        cat = a.get("risk_category") or "Macro"
        category_counts[cat] = category_counts.get(cat, 0) + 1
        total_confidence += a.get("confidence_score") or 0
        if a.get("source"):
            sources.add(a["source"])

    top_cats = sorted(category_counts.items(), key=lambda x: x[1], reverse=True)[:3]
    avg_conf = round(total_confidence / len(articles), 1) if articles else 0

    top_alerts = [
        {
            "title":              a["title"],
            "severity_level":     a.get("severity_level", "info"),
            "risk_category":      a.get("risk_category", "Macro"),
            "source":             a.get("source", ""),
            "summary":            (a.get("summary") or "")[:250],
            "tanzania_relevance": a.get("tanzania_relevance", 0),
            "africa_relevance":   a.get("africa_relevance", 0),
            "transmission_channel": a.get("transmission_channel", ""),
        }
        for a in articles
        if a.get("severity_level") in ("critical", "high")
    ][:10]

    return {
        "total":            len(articles),
        "severity_counts":  severity_counts,
        "category_counts":  category_counts,
        "top_categories":   [{"name": k, "count": v} for k, v in top_cats],
        "avg_confidence":   avg_conf,
        "sources":          sorted(sources),
        "top_alerts":       top_alerts,
    }


def _llm(prompt: str) -> str:
    result = call_gemini_text(prompt)
    if result:
        return result
    result = call_groq_text(prompt)
    if result:
        return result
    return call_ollama_text(prompt)


def gen_executive_summary(articles: list, stats: dict, date_label: str, scope_label: str) -> str:
    if not articles:
        return (
            f"No financial intelligence articles were captured for the {scope_label} scope "
            f"on {date_label}. All monitored feeds were operational. Standard watch protocols remain in effect."
        )

    def _article_block(a: dict) -> str:
        block = (f"- [{a['severity_level'].upper()}] {a['title']} "
                 f"({a['risk_category']}, TZ relevance: {a.get('tanzania_relevance', 0)}%)")
        if a.get("summary"):
            block += f"\n  {a['summary'][:200]}"
        if a.get("transmission_channel"):
            block += f"\n  Channel: {a['transmission_channel']}"
        return block

    lines   = "\n".join(_article_block(a) for a in articles[:12])
    top_cat = stats["top_categories"][0]["name"] if stats["top_categories"] else "Macro"
    prompt  = (
        f"You are a senior financial analyst at the Bank of Tanzania writing a daily intelligence brief.\n"
        f"Write a 4-5 sentence executive summary for {date_label} ({scope_label} scope).\n"
        f"Highlight dominant risk themes, any critical alerts, and Tanzania-specific implications.\n"
        f"Be factual, professional, and concise. Do not use bullet points.\n\n"
        f"TOP ARTICLES:\n{lines}\n\n"
        f"STATS: {stats['total']} articles | Critical: {stats['severity_counts']['critical']} | "
        f"High: {stats['severity_counts']['high']} | Top category: {top_cat}\n\nExecutive Summary:"
    )
    result = _llm(prompt)
    if result:
        return result
    top = articles[0]
    return (
        f"On {date_label}, {stats['total']} financial intelligence articles were monitored across "
        f"{len(stats['sources'])} data sources ({scope_label} scope). "
        f"A total of {stats['severity_counts']['critical']} critical and "
        f"{stats['severity_counts']['high']} high-severity alerts were recorded. "
        f"The dominant risk category was {top_cat}. "
        f'The leading story was: "{top["title"]}".'
    )


def gen_recommendations(articles: list, stats: dict) -> str:
    critical_high = [a for a in articles if a.get("severity_level") in ("critical", "high")][:8]
    if not critical_high:
        return (
            "1. Maintain standard surveillance protocols — no critical or high alerts recorded today.\n"
            "2. Continue monitoring FX and inflation feeds given recent global volatility.\n"
            "3. Review upcoming EAC monetary policy announcements.\n"
            "4. Ensure all data sources are operational before next collection cycle."
        )
    lines = "\n".join(
        f"- {a['title']} | {a['risk_category']} | TZ Relevance: {a['tanzania_relevance']}%"
        + (f" | Channel: {a['transmission_channel']}" if a.get("transmission_channel") else "")
        for a in critical_high
    )
    prompt = (
        "You are a senior economist at the Bank of Tanzania.\n"
        "Based on the high-priority alerts below, provide exactly 4 specific, actionable recommendations "
        "for BoT leadership. Number each 1-4. Each should be 1-2 sentences. Be direct — no preamble.\n\n"
        f"HIGH-PRIORITY ALERTS:\n{lines}\n\nRecommendations:"
    )
    result = _llm(prompt)
    if result:
        return result
    return (
        "1. Stress-test FX reserves in response to elevated currency risk signals.\n"
        "2. Convene risk committee to assess transmission channels identified in today's critical alerts.\n"
        "3. Coordinate with EAC central banks on shared regional risk exposures.\n"
        "4. Brief the Governor on high-severity developments before market open."
    )


def gen_predictions(articles: list, stats: dict, date_label: str, scope_label: str) -> str:
    if not articles:
        return "Insufficient data for short-term predictions. Continue standard monitoring."

    def _pred_block(a: dict) -> str:
        line = f"- [{a.get('severity_level', 'info').upper()}] {a['title']} ({a['risk_category']}"
        if a.get("transmission_channel"):
            line += f" via {a['transmission_channel']}"
        line += ")"
        if a.get("summary"):
            line += f"\n  {a['summary'][:180]}"
        return line

    lines  = "\n".join(_pred_block(a) for a in articles[:10])
    prompt = (
        "You are a financial risk forecaster specializing in East African markets.\n"
        f"Based on {date_label} intelligence ({scope_label} scope), provide 4 short-term predictions "
        "(7-30 day horizon) for Tanzania and East Africa. Number each 1-4. Each prediction should be "
        "1-2 sentences. Reference specific transmission channels and indicators to watch. No preamble.\n\n"
        f"INTELLIGENCE:\n{lines}\n\nPredictions:"
    )
    result = _llm(prompt)
    if result:
        return result
    return (
        "1. FX pressure on TZS likely to persist over the next 7-14 days given global dollar strength signals.\n"
        "2. Inflation indicators warrant close monitoring; CPI movement expected within 30 days.\n"
        "3. Regional banking sector sentiment remains cautious — monitor NPL disclosures.\n"
        "4. Energy price volatility may transmit to import costs within 2-3 weeks."
    )


def generate_report(scope: str = "east_africa", period_type: str = "daily") -> int | None:
    scope_label = SCOPE_LABELS.get(scope, scope)
    print(f"\n[REPORT] Generating {period_type} report — scope: {scope_label}")

    date_from, date_to, date_label = _date_range(period_type)
    print(f"  Period: {date_from} → {date_to}")

    if report_exists_for_period(date_label, scope, period_type):
        print(f"[REPORT] Already exists for {date_label} / {scope} / {period_type}. Skipping.")
        return None

    articles     = get_articles_for_period(date_from, date_to, scope=scope)
    stats        = build_stats(articles)
    generated_at = _eat_now().strftime("%Y-%m-%d %H:%M")
    date_slug    = date_from[:10]

    period_label = {"daily": "Daily", "weekly": "Weekly", "monthly": "Monthly"}.get(period_type, period_type.title())
    title        = f"{period_label} Financial Intelligence Brief ({scope_label}) — {date_label}"

    print(f"  Articles: {len(articles)} | Generating text...")
    executive_summary = gen_executive_summary(articles, stats, date_label, scope_label)
    recommendations   = gen_recommendations(articles, stats)
    predictions       = gen_predictions(articles, stats, date_label, scope_label)

    report_data = {
        "title":             title,
        "date_covered":      date_label,
        "generated_at":      generated_at,
        "article_count":     len(articles),
        "executive_summary": executive_summary,
        "recommendations":   recommendations,
        "predictions":       predictions,
        "stats":             stats,
        "articles":          articles,
        "scope":             scope,
        "scope_label":       scope_label,
        "period_type":       period_type,
    }

    scope_slug = scope.replace("_", "-")
    pdf_path   = str(REPORTS_DIR / f"BoT_{scope_slug}_{period_type}_{date_slug}.pdf")
    docx_path  = str(REPORTS_DIR / f"BoT_{scope_slug}_{period_type}_{date_slug}.docx")

    print("  Generating PDF...")
    generate_pdf(report_data, pdf_path)
    print("  Generating DOCX...")
    generate_docx(report_data, docx_path)

    report_id = save_report(
        title=title,
        report_type=period_type,
        report_scope=scope,
        date_covered=date_label,
        generated_at=generated_at,
        article_count=len(articles),
        executive_summary=executive_summary,
        recommendations=recommendations,
        predictions=predictions,
        stats=stats,
        pdf_path=pdf_path  if os.path.exists(pdf_path)  else None,
        docx_path=docx_path if os.path.exists(docx_path) else None,
    )
    print(f"[REPORT] Done — report ID {report_id} saved.\n")
    return report_id


def generate_all_scopes(period_type: str = "daily"):
    """Generate reports for all 3 scopes. Small delay between calls to avoid rate limits."""
    for scope in SCOPES:
        generate_report(scope, period_type)
        time.sleep(3)


def generate_daily_report():
    """Legacy single-report wrapper kept for backwards compatibility."""
    generate_report("east_africa", "daily")


if __name__ == "__main__":
    import sys
    scope_arg       = sys.argv[1] if len(sys.argv) > 1 else "east_africa"
    period_type_arg = sys.argv[2] if len(sys.argv) > 2 else "daily"
    generate_report(scope_arg, period_type_arg)
