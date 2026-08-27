import os

from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import articles, alerts, dashboard, risk, news, reports, health, feeds, auth, admin, sentiment
from app.api.deps import get_current_user
from app.db.feeds import init_feeds
from app.db.users import seed_users

app = FastAPI(
    title="FinWatch Intelligence API",
    description="Bank of Tanzania — News Analysis for Financial Crisis Intelligence",
    version="1.0.0",
)

# Restrict cross-origin access to the known frontend origin(s). Override/extend
# with FRONTEND_ORIGINS (comma-separated) in the environment.
_default_origins = "https://finwatch.tlms.live,http://localhost:8080,http://localhost:3000"
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("FRONTEND_ORIGINS", _default_origins).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_feeds()
seed_users()

# Public
app.include_router(health.router)
app.include_router(auth.router)

# Everything else requires a valid access token. (reports.py declares auth
# per-endpoint so its file downloads can accept the token as a query param.)
protected = [Depends(get_current_user)]
app.include_router(articles.router, dependencies=protected)
app.include_router(alerts.router, dependencies=protected)
app.include_router(dashboard.router, dependencies=protected)
app.include_router(risk.router, dependencies=protected)
app.include_router(sentiment.router, dependencies=protected)
app.include_router(news.router, dependencies=protected)
app.include_router(reports.router)
app.include_router(feeds.router, dependencies=protected)
app.include_router(admin.router)  # routes guard themselves with require_admin
