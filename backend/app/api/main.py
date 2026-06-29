from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import articles, alerts, dashboard, risk, news, reports, health, feeds
from app.db.feeds import init_feeds

app = FastAPI(
    title="FinWatch Intelligence API",
    description="Bank of Tanzania — News Analysis for Financial Crisis Intelligence",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_feeds()

app.include_router(health.router)
app.include_router(articles.router)
app.include_router(alerts.router)
app.include_router(dashboard.router)
app.include_router(risk.router)
app.include_router(news.router)
app.include_router(reports.router)
app.include_router(feeds.router)
