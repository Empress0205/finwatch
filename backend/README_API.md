# FinWatch Intelligence API

Core REST API for financial news analysis, risk scoring, and report generation.

## Local Development

### Prerequisites
```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### Start the API server
```bash
python -m uvicorn app.api.main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at `http://localhost:8000`

### Interactive API Documentation
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

## Authentication

All endpoints except `/health` and `/auth/*` require a valid JWT access token.

### Login
```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "your-password"}'
```

Response:
```json
{
  "access_token": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "refresh_token": "...",
  "user": {"username": "admin", "role": "Administrator"}
}
```

### Using Access Token
```bash
curl -H "Authorization: Bearer $ACCESS_TOKEN" \
  http://localhost:8000/articles
```

## Core Endpoints

### Public
| Method | Path | Description |
|--------|------|-------------|
| GET | /health | Service health check |
| POST | /auth/login | Authenticate and get tokens |
| POST | /auth/refresh | Refresh expired access token |
| POST | /auth/logout | Revoke refresh token |

### Protected (require valid access token)
| Method | Path | Description |
|--------|------|-------------|
| GET | /articles | List all articles (filterable) |
| GET | /articles/{id} | Get specific article |
| GET | /alerts | Critical/High severity articles only |
| GET | /risk-scores | Current risk scores by category |
| GET | /dashboard/stats | KPI summary statistics |
| GET | /news/live | Latest summarized articles with AI analysis |
| GET | /sentiment | Sentiment analysis across articles |
| GET | /feeds | Configured RSS feed list |
| POST | /reports/pdf | Generate PDF risk report |
| POST | /reports/docx | Generate DOCX risk report |

### Admin-only
| Method | Path | Description |
|--------|------|-------------|
| GET | /admin/users | List all user accounts |
| POST | /admin/users | Create new user |
| POST | /admin/users/{id}/disable | Disable user account |
| POST | /admin/users/{id}/password | Force password reset |

## Query Examples

### Filter articles by severity and category
```bash
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:8000/articles?severity=critical&category=FX+Risk&limit=10"
```

### Search articles by keyword
```bash
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:8000/articles?search=Tanzania+inflation&limit=20"
```

### Get risk scores
```bash
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:8000/risk-scores
```

Response:
```json
{
  "banking": 65,
  "fx_market": 42,
  "inflation": 58,
  "liquidity": 35,
  "external_sector": 71
}
```

## Error Responses

All errors follow standard HTTP status codes:

- `400 Bad Request` - Invalid query parameters
- `401 Unauthorized` - Missing or invalid token
- `403 Forbidden` - Insufficient permissions (admin endpoints)
- `404 Not Found` - Resource not found
- `500 Internal Server Error` - Server error

Example error response:
```json
{
  "detail": "Invalid or expired refresh token"
}
```

## Development & Testing

### Run tests
```bash
cd backend
python test_classifier.py       # Test keyword classifier
python test_full_pipeline.py    # Test full data pipeline
```

### Database access
```bash
# Connect to local SQLite or Postgres
sqlite3 news.db
# or
psql -U finwatch -d finwatch -h localhost
```

### Background services
The system runs three main services:

1. **API Server** (`app.api.main:app`) - REST API
2. **Scheduler** (`collectors.scheduler.main`) - Fetches RSS feeds every 5 minutes
3. **Processor** (`ai.summarization.pipeline`) - AI summarization of articles

All three are managed by Docker Compose in production.

## Configuration

See `app/config/settings.py` for:
- RSS feed sources
- AI model selection (Groq vs. Ollama)
- Relevance filtering thresholds
- Risk categories and keywords

## Rate Limiting

Currently, there is no rate limiting on API endpoints. For production deployments, configure rate limiting at the Nginx proxy level or add middleware to `app.api.main:app`.
