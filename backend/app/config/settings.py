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
GROQ_API_KEY  = os.environ.get("GROQ_API_KEY", "")
GROQ_MODEL    = "llama-3.3-70b-versatile"
GROQ_URL      = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

# RSS feeds to monitor
FEEDS = [
    # --- Global wire services (direct feeds) ---
    "https://feeds.bbci.co.uk/news/business/rss.xml",
    "https://feeds.bbci.co.uk/news/world/africa/rss.xml",
    "https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml",
    # Reuters removed public RSS — Google News gives titles at minimum
    "https://news.google.com/rss/search?q=site:reuters.com+africa+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:reuters.com+Tanzania&hl=en-US&gl=US&ceid=US:en",

    # --- Multilateral institutions ---
    # Direct IMF/AfDB/World Bank feeds are bot-blocked (403) or decommissioned
    # (feeds.worldbank.org no longer resolves) — reach them via Google News.
    # Headlines only; full text often won't scrape (visible on the scorecard).
    "https://news.google.com/rss/search?q=site:imf.org&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:worldbank.org&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:afdb.org&hl=en-US&gl=US&ceid=US:en",

    # --- AllAfrica (open aggregator — real article content) ---
    "https://allafrica.com/tools/headlines/rdf/tanzania/headlines.rdf",
    "https://allafrica.com/tools/headlines/rdf/eastafrica/headlines.rdf",

    # --- Tanzania local sources ---
    "https://www.thecitizen.co.tz/rss.xml",
    "https://dailynews.co.tz/rss/",
    # ippmedia.com dropped its RSS endpoint — Google indexes it thinly but >0
    "https://news.google.com/rss/search?q=site:ippmedia.com&hl=en-US&gl=US&ceid=US:en",

    # --- East Africa regional (Nation Media Group bot-blocks direct fetches) ---
    "https://news.google.com/rss/search?q=site:theeastafrican.co.ke&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:businessdailyafrica.com&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:nation.africa+business&hl=en-US&gl=US&ceid=US:en",

    # --- Targeted Tanzania searches (Google News — pulls from many sources at once) ---
    "https://news.google.com/rss/search?q=Tanzania+economy+shilling&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Tanzania+inflation+%22Bank+of+Tanzania%22&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Tanzania+%22natural+gas%22+gold&hl=en-US&gl=US&ceid=US:en",

    # --- East Africa / EAC monetary (Google News — multi-source) ---
    "https://news.google.com/rss/search?q=%22East+Africa%22+banking+EAC&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Kenya+%22central+bank%22+%22interest+rate%22&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Uganda+%22central+bank%22+%22interest+rate%22&hl=en-US&gl=US&ceid=US:en",

    # --- International financial media (paywalled — Google News for titles only) ---
    "https://news.google.com/rss/search?q=site:ft.com+africa+economy&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=site:bloomberg.com+africa+economy&hl=en-US&gl=US&ceid=US:en",

    # --- Official sources (added 2026-07: policy straight from the source) ---
    "https://www.centralbank.go.ke/feed/",
    "https://news.google.com/rss/search?q=site:bot.go.tz&hl=en-US&gl=US&ceid=US:en",

    # --- Commodities (gold is Tanzania's top export; minerals/energy drive trade) ---
    "https://www.mining.com/feed/",
    "https://news.google.com/rss/search?q=%22gold+price%22&hl=en-US&gl=US&ceid=US:en",

    # --- Geopolitical / crisis (charter: geopolitical events are a monitored channel) ---
    "https://www.aljazeera.com/xml/rss/all.xml",
    "https://reliefweb.int/updates/rss.xml?advanced-search=%28PC244%29",

    # --- Additional Tanzania monitors (Google News — multi-source) ---
    "https://news.google.com/rss/search?q=%22Dar+es+Salaam+Stock+Exchange%22&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Tanzania+eurobond+OR+%22public+debt%22&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=Tanzania+%22mobile+money%22&hl=en-US&gl=US&ceid=US:en",
    "https://news.google.com/rss/search?q=IMF+Tanzania+loan+OR+program&hl=en-US&gl=US&ceid=US:en",

    # --- AllAfrica additions (same aggregator as above, working endpoints) ---
    "https://allafrica.com/tools/headlines/rdf/business/headlines.rdf",
    "https://allafrica.com/tools/headlines/rdf/kenya/headlines.rdf",
]

# Relevance keywords for article filtering
KEYWORDS = [
    "Tanzania", "oil", "inflation", "bank", "IMF",
    "fuel", "trade", "gold", "TZS", "shilling",
    "East Africa", "EAC", "monetary policy", "NPL",
    "exchange rate", "forex", "GDP", "credit",
    "Dar es Salaam", "natural gas", "COMESA",
    "central bank", "interest rate", "balance of payments",
    "remittances", "mining", "commodity", "economy",
]

RISK_CATEGORIES = [
    "FX Risk", "Banking", "Inflation", "Liquidity",
    "External Sector", "Macro", "Credit",
]

# Read-side risk filter (SQL fragment, no bound params — safe to inline).
# An article only counts toward the composite risk score, sector scores,
# affected-sectors evidence, dashboard alarm counts and the alerts queue when:
#   1. it is genuinely relevant to the Tanzanian/East-African economy, and
#   2. it was classified by the real AI — NOT the crude keyword fallback, whose
#      severity is an unreliable guess that over-produces false "critical"s.
# This is a display/scoring filter only: nothing is deleted, every article is
# still collected and stored, and relaxing the thresholds instantly restores it.
RISK_RELEVANCE_SQL = (
    "(tanzania_relevance >= 40 OR africa_relevance >= 50) "
    "AND COALESCE(used_fallback_classifier, 0) = 0"
)

SEVERITY_LEVELS = ["critical", "high", "medium", "low", "info"]

INGESTION_INTERVAL = 5  # minutes
