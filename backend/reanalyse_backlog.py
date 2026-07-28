"""
Backlog re-analysis — standalone runner.

Run INSIDE the processor container (where the LLM key is available), via the
"Reanalyse Backlog" GitHub Actions workflow. Re-scores existing articles through
the current prompt + risk policy to correct rows classified before the
economic-substance gate existed. Unless DRY_RUN, it writes the corrected labels
back; it never deletes anything and never touches the summary text.

Env vars (all optional):
  DRY_RUN      "true"/"false"  (default true)  — when true, writes NOTHING.
  DAYS         lookback window in days          (default 30)
  LIMIT        max articles to process          (default 500)
  ONLY_ALERTS  "true"/"false"  (default true)  — restrict to critical/high rows.
  PACING       seconds between LLM calls        (default 1.5)
"""
import os
import sys
import time

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from app.db.articles import get_articles_for_reanalysis, update_article_classification
from ai.summarization.reanalysis import reclassify_from_summary


def _flag(name: str, default: bool) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


DRY_RUN = _flag("DRY_RUN", True)
DAYS = int(os.environ.get("DAYS", "30"))
LIMIT = int(os.environ.get("LIMIT", "500"))
ONLY_ALERTS = _flag("ONLY_ALERTS", True)
PACING = float(os.environ.get("PACING", "1.5"))

_SEV_RANK = {"critical": 0, "high": 1, "medium": 2, "low": 3, "info": 4}


def _is_alarm(sev) -> bool:
    return _SEV_RANK.get(sev, 4) <= 1  # critical/high


def main():
    mode = "DRY RUN (writes nothing)" if DRY_RUN else "APPLY (writes labels)"
    rows = get_articles_for_reanalysis(DAYS, LIMIT, ONLY_ALERTS)

    print(f"=== Backlog re-analysis — {mode} ===")
    print(f"Scope: {'critical/high only' if ONLY_ALERTS else 'all severities'}, "
          f"last {DAYS} days, limit {LIMIT}  ->  {len(rows)} articles")
    print("-" * 92)

    done = changed = alarms_cleared = skipped = 0
    for r in rows:
        new = reclassify_from_summary(r["title"], r["summary"])
        done += 1
        if not new:
            skipped += 1
            time.sleep(PACING)  # back off even on skips (e.g. transient rate limits)
            continue

        old_sev, new_sev = r.get("severity_level"), new["severity_level"]
        old_cat, new_cat = r.get("risk_category"), new["risk_category"]
        if new_sev != old_sev or new_cat != old_cat:
            changed += 1
            if _is_alarm(old_sev) and not _is_alarm(new_sev):
                alarms_cleared += 1
            print(f"  [{old_sev:>8} -> {new_sev:<7}] {(r.get('title') or '')[:64]}")

        if not DRY_RUN:
            update_article_classification(
                r["id"], new_sev, new_cat,
                new["tanzania_relevance"], new["africa_relevance"],
                new["sentiment"], new["confidence_score"])

        time.sleep(PACING)

    print("-" * 92)
    print(f"Processed: {done}  |  Changed: {changed}  |  "
          f"Alarms cleared (crit/high -> lower): {alarms_cleared}  |  "
          f"Skipped (no LLM result): {skipped}")
    if DRY_RUN:
        print("\nDRY RUN — nothing was written. Re-run with dry_run=false to apply.")
    else:
        print("\nAPPLIED — corrected labels written to the database.")


if __name__ == "__main__":
    main()
