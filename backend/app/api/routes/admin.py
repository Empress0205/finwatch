"""
Admin operations — backlog re-analysis.

Re-scores existing articles through the current prompt + risk policy to fix rows
that were classified before the economic-substance gate existed (the Ebola /
café / other-country "criticals" still sitting in the queue).

Runs as a single background thread inside the api process (the API runs one
uvicorn worker, so in-memory job state is authoritative). `dry_run` computes the
before→after changes and writes NOTHING — always run that first, review, then
run for real. The job is bounded (days + limit) and idempotent: re-running just
re-applies the same logic, and a transient LLM outage skips a row rather than
overwriting a good label.
"""
import threading
import time
from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import require_admin
from app.db.articles import get_articles_for_reanalysis, update_article_classification
from ai.summarization.reanalysis import reclassify_from_summary

router = APIRouter(prefix="/admin", tags=["admin"])

# Pace LLM calls so a run doesn't trip Groq rate limits while the processor is
# also classifying new articles against the same key.
_PACING_SECONDS = 1.5

_SEV_RANK = {"critical": 0, "high": 1, "medium": 2, "low": 3, "info": 4}
_ALARM_RANK = 1  # critical/high


def _is_alarm(sev) -> bool:
    return _SEV_RANK.get(sev, 4) <= _ALARM_RANK


_STATUS_FIELDS = ("running", "dry_run", "total", "done", "changed",
                  "alarms_cleared", "started_at", "finished_at", "error", "samples")

_job = {k: None for k in _STATUS_FIELDS}
_job.update(running=False, total=0, done=0, changed=0, alarms_cleared=0, samples=[])
_lock = threading.Lock()


class ReanalyseIn(BaseModel):
    days: int = 30
    limit: int = 500
    only_alerts: bool = False
    dry_run: bool = True


def _status() -> dict:
    return {k: _job[k] for k in _STATUS_FIELDS}


def _run(params: ReanalyseIn):
    try:
        rows = get_articles_for_reanalysis(params.days, params.limit, params.only_alerts)
        _job.update(total=len(rows), done=0, changed=0, alarms_cleared=0, samples=[])
        for r in rows:
            try:
                new = reclassify_from_summary(r["title"], r["summary"])
            except Exception:
                new = None
            _job["done"] += 1
            if not new:
                continue

            old_sev, new_sev = r.get("severity_level"), new["severity_level"]
            if new_sev != old_sev or new["risk_category"] != r.get("risk_category"):
                _job["changed"] += 1
                if _is_alarm(old_sev) and not _is_alarm(new_sev):
                    _job["alarms_cleared"] += 1
                if len(_job["samples"]) < 30:
                    _job["samples"].append({
                        "id": r["id"], "title": (r.get("title") or "")[:80],
                        "old": old_sev, "new": new_sev,
                        "old_cat": r.get("risk_category"), "new_cat": new["risk_category"],
                    })

            if not params.dry_run:
                update_article_classification(
                    r["id"], new["severity_level"], new["risk_category"],
                    new["tanzania_relevance"], new["africa_relevance"],
                    new["sentiment"], new["confidence_score"])

            time.sleep(_PACING_SECONDS)
    except Exception as e:  # noqa: BLE001 — surface any failure to the status endpoint
        _job["error"] = str(e)
    finally:
        _job["running"] = False
        _job["finished_at"] = datetime.utcnow().isoformat()


@router.post("/reanalyse")
def start_reanalyse(body: ReanalyseIn, _: dict = Depends(require_admin)):
    with _lock:
        if _job["running"]:
            return {"started": False,
                    "reason": "a re-analysis job is already running",
                    "status": _status()}
        _job.update(running=True, dry_run=body.dry_run, error=None,
                    started_at=datetime.utcnow().isoformat(), finished_at=None,
                    total=0, done=0, changed=0, alarms_cleared=0, samples=[])
    threading.Thread(target=_run, args=(body,), daemon=True).start()
    return {"started": True, "dry_run": body.dry_run,
            "scope": {"days": body.days, "limit": body.limit,
                      "only_alerts": body.only_alerts}}


@router.get("/reanalyse/status")
def reanalyse_status(_: dict = Depends(require_admin)):
    return _status()
