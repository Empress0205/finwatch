import os
from pathlib import Path

_BACKEND_ROOT = Path(__file__).parent.parent.parent  # backend/

# Load .env from backend/
_env_path = _BACKEND_ROOT / ".env"
if _env_path.exists():
    for _line in _env_path.read_text().splitlines():
        _line = _line.strip()
        if _line and not _line.startswith("#") and "=" in _line:
            _k, _, _v = _line.partition("=")
            os.environ.setdefault(_k.strip(), _v.strip())

# Database
# Set DATABASE_URL for PostgreSQL (Docker / production).
# Falls back to SQLite when DATABASE_URL is not set (local dev).
DATABASE_URL = os.environ.get("DATABASE_URL", "")

_new_db = _BACKEND_ROOT / "news.db"
_old_db = _BACKEND_ROOT / "news_ingestion" / "news.db"
DB_PATH = str(_new_db if (_new_db.exists() or not _old_db.exists()) else _old_db)

# Generated report output directory
REPORTS_DIR = _BACKEND_ROOT / "generated_reports"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)

# LLM endpoints
OLLAMA_URL  = "http://localhost:11434/api/generate"
MODEL_NAME  = "llama3.2"
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
GROQ_MODEL  = "llama-3.3-70b-versatile"
GROQ_URL    = "https://api.groq.com/openai/v1/chat/completions"

# RSS feeds to monitor
FEEDS = [
    # --- Global wire services ---
    "https://feeds.bbci.co.uk/news/business/rss.xml",
    "https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml",
    "https://news.google.com/rss/search?q=site:reuters.com+business&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:reuters.com+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:reuters.com+markets&hl=en-US&gl=US&ceid=US:en",
    # --- Multilateral institutions ---
    "https://news.google.com/rss/search?q=site:worldbank.org+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:worldbank.org+inflation&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:imf.org+inflation&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:imf.org+Tanzania&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:afdb.org+trade&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:afdb.org+economy&hl=en-US&gl=US&ceid=US:en",
    # --- Tanzania local sources ---
    "https://news.google.com/rss/search?q=site:thecitizen.co.tz+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:thecitizen.co.tz+bank&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:dailynews.co.tz+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:ippmedia.com+economy&hl=en-US&gl=US&ceid=US:en",
    # --- East Africa regional ---
    "https://news.google.com/rss/search?q=site:theeastafrican.co.ke+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:theeastafrican.co.ke+banking&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:businessdailyafrica.com+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:nation.africa+economy&hl=en-US&gl=US&ceid=US:en",
    # --- Targeted Tanzania searches ---
    "https://news.google.com/rss/search?q=Tanzania+economy+shilling&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Tanzania+inflation+%22Bank+of+Tanzania%22&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Tanzania+%22natural+gas%22+gold&hl=en-US&gl=US&ceid=US:en",
    # --- East Africa / EAC monetary ---
    "https://news.google.com/rss/search?q=%22East+Africa%22+banking+EAC&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Kenya+%22central+bank%22+%22interest+rate%22&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Uganda+%22central+bank%22+%22interest+rate%22&hl=en-US&gl=US&ceid=US:en",
    # --- International financial media (Africa focus) ---
    "https://news.google.com/rss/search?q=site:ft.com+africa+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:bloomberg.com+africa+economy&hl=en-US&gl=US&ceid=US:en",
]

# Relevance keywords for article filtering
KEYWORDS = [
    "Tanzania", "oil", "inflation", "bank", "IMF",
    "fuel", "trade", "gold", "TZS", "shilling",
    "East Africa", "EAC", "monetary policy", "NPL",
    "exchange rate", "forex", "GDP", "credit",
    "Dar es Salaam", "natural gas", "COMESA",
    "central bank", "interest rate", "balance of payments",
    "remittances", "mining", "commodity",
]

RISK_CATEGORIES = [
    "FX Risk", "Banking", "Inflation", "Liquidity",
    "External Sector", "Macro", "Credit",
]

SEVERITY_LEVELS = ["critical", "high", "medium", "low", "info"]

INGESTION_INTERVAL = 5  # minutes
