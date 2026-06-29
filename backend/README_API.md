# FinWatch Intelligence API

## Start the server

```bash
cd backend
python -m uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /health | Health check |
| GET | /articles | List articles (filterable) |
| GET | /articles/{id} | Single article |
| GET | /alerts | High/Critical severity articles |
| GET | /risk-scores | Risk scores by category |
| GET | /dashboard/stats | KPI statistics |
| GET | /news/live | Latest summarized articles |

## Article filters

`/articles?severity=high&category=FX+Risk&search=Tanzania&limit=20&offset=0`

## Interactive docs

`http://localhost:8000/docs`

## Run tests

```bash
cd backend
python test_classifier.py       # keyword classifier
python test_full_pipeline.py    # DB + API
```
