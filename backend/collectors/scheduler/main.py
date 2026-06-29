"""
Entry point for the news collection and report scheduling service.
Run from backend/ with: python -m collectors.scheduler.main
"""
import sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

import calendar
from datetime import datetime, timedelta, timezone

import schedule
import time

from collectors.rss.pipeline import collect_news
from reports.generator import generate_all_scopes

EAT_OFFSET = timedelta(hours=3)

def _eat_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None) + EAT_OFFSET

def _is_last_day_of_month() -> bool:
    now      = _eat_now()
    last_day = calendar.monthrange(now.year, now.month)[1]
    return now.day == last_day

def _maybe_monthly():
    if _is_last_day_of_month():
        print("[SCHEDULER] Last day of month — generating monthly reports for all scopes.")
        generate_all_scopes(period_type="monthly")

# ── News collection ───────────────────────────────────────────────────────────
schedule.every(5).minutes.do(collect_news)

# ── Daily reports — 21:00 UTC = 00:00 EAT (Tanzania, UTC+3) ─────────────────
schedule.every().day.at("21:00").do(generate_all_scopes, period_type="daily")

# ── Weekly reports — Friday 21:00 UTC = Saturday 00:00 EAT ──────────────────
schedule.every().friday.at("21:00").do(generate_all_scopes, period_type="weekly")

# ── Monthly reports — last day of month at 21:00 UTC ─────────────────────────
schedule.every().day.at("21:00").do(_maybe_monthly)

# ── Startup: collect immediately, don't wait 5 minutes ───────────────────────
collect_news()

print(
    "Pipeline started.\n"
    "  Collection : every 5 min\n"
    "  Daily      : 21:00 UTC (00:00 EAT) — all 3 scopes\n"
    "  Weekly     : Friday 21:00 UTC — all 3 scopes\n"
    "  Monthly    : last day of month 21:00 UTC — all 3 scopes\n"
)

while True:
    schedule.run_pending()
    time.sleep(1)
