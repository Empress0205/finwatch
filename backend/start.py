"""
FinWatch Intelligence — single-command launcher.
Starts the news pipeline, article processor, and API server simultaneously.

Usage:
    cd finwatch-insights/backend
    python start.py
"""

import subprocess
import sys
import os
import time
from pathlib import Path

BASE = Path(__file__).parent
LOGS = BASE / "logs"
LOGS.mkdir(exist_ok=True)

# Prefer Python 3.11 where all packages are installed.
_PY311 = Path(r"C:\Users\HP\AppData\Local\Programs\Python\Python311\python.exe")
PYTHON = str(_PY311) if _PY311.exists() else sys.executable

SERVICES = [
    {
        "name": "News Pipeline     ",
        "cmd":  [PYTHON, "-m", "collectors.scheduler.main"],
        "cwd":  str(BASE),
    },
    {
        "name": "Article Processor ",
        "cmd":  [PYTHON, "-m", "ai.summarization.pipeline"],
        "cwd":  str(BASE),
    },
    {
        "name": "API Server        ",
        "cmd":  [PYTHON, "-m", "uvicorn", "app.api.main:app",
                 "--host", "0.0.0.0", "--port", "8000", "--reload"],
        "cwd":  str(BASE),
    },
]


def start_all():
    procs = []
    for svc in SERVICES:
        env = os.environ.copy()
        env["PYTHONIOENCODING"] = "utf-8"
        log_name = svc["name"].strip().lower().replace(" ", "_") + ".log"
        log_file = open(LOGS / log_name, "a", encoding="utf-8", errors="replace")
        p = subprocess.Popen(
            svc["cmd"], cwd=svc["cwd"], env=env,
            stdout=log_file, stderr=subprocess.STDOUT,
        )
        procs.append((svc["name"], p))
        print(f"  [STARTED] {svc['name']} (PID {p.pid})")
    return procs


def monitor(procs):
    print("\nAll services running. Press Ctrl+C to stop all.\n")
    try:
        while True:
            time.sleep(5)
            for i, (name, p) in enumerate(procs):
                ret = p.poll()
                if ret is not None:
                    print(f"\n  [STOPPED] {name} exited with code {ret}. Restarting...")
                    svc = next(s for s in SERVICES if s["name"] == name)
                    env = os.environ.copy()
                    env["PYTHONIOENCODING"] = "utf-8"
                    log_name = svc["name"].strip().lower().replace(" ", "_") + ".log"
                    log_file = open(LOGS / log_name, "a", encoding="utf-8", errors="replace")
                    new_p = subprocess.Popen(
                        svc["cmd"], cwd=svc["cwd"], env=env,
                        stdout=log_file, stderr=subprocess.STDOUT,
                    )
                    procs[i] = (name, new_p)
                    print(f"  [RESTARTED] {name} (PID {new_p.pid})")
    except KeyboardInterrupt:
        print("\n\nShutting down all services...")
        for name, p in procs:
            p.terminate()
            print(f"  [STOPPED] {name}")
        print("Done.")


if __name__ == "__main__":
    print("=" * 50)
    print("  FinWatch Intelligence — Starting services")
    print("=" * 50)
    print(f"\n  API  →  http://localhost:8000")
    print(f"  Docs →  http://localhost:8000/docs\n")
    procs = start_all()
    monitor(procs)
