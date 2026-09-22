# FinWatch Intelligence Platform

A comprehensive financial intelligence and economic risk monitoring system. FinWatch analyzes real-time news feeds, economic indicators, and geopolitical events to identify financial risks and systemic vulnerabilities across regional markets.

## 📋 Features

- **Risk Scoring System**: Real-time composite risk indices across Banking, FX Markets, Inflation, Liquidity, and External Sectors
- **AI-Powered Analysis**: Automatic news summarization and relevance classification using Groq LLM
- **RSS Feed Integration**: Monitors 30+ global and regional news sources for financial intelligence
- **Human-in-the-Loop Validation**: Analysts can flag, override, or validate AI-generated risk assessments
- **Report Generation**: PDF and DOCX exports of risk analyses and trends
- **Multi-tenant Authentication**: Role-based access control (Administrator, Senior Analyst, Risk Officer)

## 🏗️ Technology Stack

**Frontend**: React 19, TypeScript, Vite, TanStack Router & Query, Tailwind CSS  
**Backend**: FastAPI (Python 3.11), PostgreSQL 16, Uvicorn  
**Infrastructure**: Docker Compose, Nginx reverse proxy, Let's Encrypt SSL  
**AI**: Groq API for LLM-powered news summarization  

## 📦 Project Structure

```
finwatch/
├── frontend/               # React/Vite application
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── routes/        # TanStack Router pages
│   │   ├── config/        # Design tokens & theme
│   │   └── lib/           # Auth context & utilities
│   ├── Dockerfile         # Multi-stage frontend build
│   └── package.json
├── backend/               # FastAPI API & background jobs
│   ├── app/
│   │   ├── api/           # API route handlers
│   │   ├── db/            # Database models & queries
│   │   ├── auth/          # JWT & password management
│   │   ├── collectors/    # RSS feed ingestion
│   │   ├── ai/            # LLM summarization pipeline
│   │   └── config/        # Settings & environment
│   ├── Dockerfile
│   ├── requirements.txt
│   └── README_API.md      # API documentation
├── nginx/                 # Reverse proxy config
│   └── nginx.conf         # SSL/TLS, gzip, routing
├── docker-compose.yml     # Local development
├── docker-compose.prod.yml # Production (uses pre-built images)
└── .env.example           # Environment template
```

## 🚀 Quick Start (Local Development)

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for frontend development outside Docker)
- Python 3.11+ (for backend development outside Docker)

### 1. Clone & configure

```bash
git clone <your-repo-url>
cd finwatch
cp .env.example .env
```

### 2. Update `.env` with required values

```bash
# Generate random secrets
POSTGRES_PASSWORD=$(openssl rand -base64 32)
JWT_SECRET=$(openssl rand -hex 32)

# Set initial admin credentials (will only be used if database is empty)
INITIAL_ADMIN_USERNAME=admin
INITIAL_ADMIN_PASSWORD=YourSecurePassword123!

# Get from https://console.groq.com
GROQ_API_KEY=your_key_here

# For local dev, keep the default
VITE_API_URL=http://localhost:8000
```

### 3. Start services

```bash
docker compose up
```

Access the application:
- **Frontend**: http://localhost:3000
- **API docs**: http://localhost:8000/docs
- **Database**: localhost:5432 (user: finwatch, password from .env)

Log in with the credentials you set in `INITIAL_ADMIN_USERNAME` and `INITIAL_ADMIN_PASSWORD`.

## 🌐 Production Deployment

FinWatch is designed for cloud/VPS deployment. The production configuration uses:
- Pre-built Docker images from Docker Hub
- Nginx as reverse proxy with SSL/TLS (Let's Encrypt Certbot)
- Automated health checks and restarts
- Persistent volumes for database, reports, and logs

### Deployment Steps

1. **Prepare the server**
   ```bash
   # Ubuntu 20.04+ / Debian 11+
   sudo apt update && sudo apt install -y docker.io docker-compose
   sudo usermod -aG docker $(whoami)
   ```

2. **Clone and configure**
   ```bash
   git clone <your-repo-url> /opt/finwatch
   cd /opt/finwatch
   cp .env.example .env
   ```

3. **Set environment variables** (edit `.env`)
   ```bash
   # Strong random values
   POSTGRES_PASSWORD=$(openssl rand -base64 32)
   JWT_SECRET=$(openssl rand -hex 32)
   INITIAL_ADMIN_USERNAME=admin
   INITIAL_ADMIN_PASSWORD=$(openssl rand -base64 12)!
   GROQ_API_KEY=your_groq_api_key
   
   # Update domain and API URL
   VITE_API_URL=https://your-domain.com/api
   ```

4. **Update nginx configuration**
   - Edit `nginx/nginx.conf`
   - Replace `finwatch.tlms.live` with your domain (appears 2 times)
   - Adjust SSL certificate paths if needed

5. **Start services**
   ```bash
   docker compose -f docker-compose.prod.yml up -d
   ```

6. **Verify**
   ```bash
   curl http://localhost:8000/health
   docker compose logs -f
   ```

7. **Set up SSL** (if using Let's Encrypt)
   ```bash
   docker exec finwatch-certbot certbot certonly --webroot \
     -w /var/www/certbot \
     -d your-domain.com \
     --email your-email@example.com
   ```

   Then restart Nginx:
   ```bash
   docker compose restart nginx
   ```

### Environment Variables (Production)

| Variable | Required | Description |
|----------|----------|-------------|
| `POSTGRES_PASSWORD` | ✓ | Strong DB password (min 16 chars) |
| `JWT_SECRET` | ✓ | Hex string for signing tokens (generate: `openssl rand -hex 32`) |
| `INITIAL_ADMIN_USERNAME` | ✓ | First admin account (only created if DB empty) |
| `INITIAL_ADMIN_PASSWORD` | ✓ | Admin password (min 10 chars, mixed case, numbers) |
| `GROQ_API_KEY` | ✓ | From https://console.groq.com |
| `VITE_API_URL` | ✓ | Browser-facing API URL (e.g., `https://your-domain.com/api`) |

### Security Considerations

- **Never commit `.env`** — use `.env.example` as template
- **Rotate `JWT_SECRET`** periodically (invalidates all active sessions)
- **Use strong passwords** for `INITIAL_ADMIN_PASSWORD` (min 10 chars, uppercase, lowercase, numbers)
- **Configure firewall**: Only expose ports 80 (HTTP) and 443 (HTTPS)
- **Monitor logs**: `docker compose logs -f`
- **Regular backups**: Back up the `pg_data` volume frequently
- **Update images**: Periodically pull latest images with `docker compose pull`

## 🔌 API Documentation

See [backend/README_API.md](backend/README_API.md) for detailed API endpoints, examples, and testing.

## 🛠️ Development

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn app.api.main:app --reload
```

### Database Migrations
The database schema is automatically initialized on first startup.

## 📝 License

This project is provided as-is for evaluation and deployment.
