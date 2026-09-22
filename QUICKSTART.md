# FinWatch Quickstart

Get FinWatch running in 5 minutes (local) or 15 minutes (production).

## 🐳 Local (Docker Compose)

```bash
# 1. Clone and configure
git clone <repo-url>
cd finwatch
cp .env.example .env

# 2. Edit .env with required values
nano .env
# Set: GROQ_API_KEY, POSTGRES_PASSWORD, JWT_SECRET, 
#      INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_PASSWORD

# 3. Start services
docker compose up

# 4. Open browser
# Frontend: http://localhost:3000
# API docs: http://localhost:8000/docs
```

Log in with the admin credentials you set in `.env`.

---

## 🚀 Production (VPS/Cloud)

### Quick Setup
```bash
# 1. SSH to your server
ssh user@your-server.com

# 2. Clone repository
git clone <repo-url> /opt/finwatch
cd /opt/finwatch
cp .env.example .env

# 3. Generate secrets
POSTGRES_PASSWORD=$(openssl rand -base64 32)
JWT_SECRET=$(openssl rand -hex 32)
ADMIN_PASSWORD=$(openssl rand -base64 16)

# 4. Edit .env and set:
nano .env
# POSTGRES_PASSWORD=<generated>
# JWT_SECRET=<generated>
# INITIAL_ADMIN_USERNAME=admin
# INITIAL_ADMIN_PASSWORD=<generated>
# GROQ_API_KEY=<your-key-from-https://console.groq.com>
# VITE_API_URL=https://your-domain.com/api

# 5. Update domain in nginx config
nano nginx/nginx.conf
# Replace 'finwatch.tlms.live' with your domain (2 places)

# 6. Create SSL directories
mkdir -p nginx/certbot/{conf,www}

# 7. Start services
docker compose -f docker-compose.prod.yml up -d

# 8. Get SSL certificate
docker exec finwatch-nginx certbot certonly --webroot \
  -w /var/www/certbot \
  -d your-domain.com \
  --email your@email.com \
  --agree-tos

# 9. Restart with SSL enabled
docker compose -f docker-compose.prod.yml restart nginx

# 10. Visit https://your-domain.com and log in
```

---

## Required Values

Before starting, you must provide:

| Variable | Example | Where to get |
|----------|---------|-------------|
| `GROQ_API_KEY` | `gsk_xxxxx...` | https://console.groq.com (free) |
| `POSTGRES_PASSWORD` | Random 32-char string | `openssl rand -base64 32` |
| `JWT_SECRET` | Random 64-char hex | `openssl rand -hex 32` |
| `INITIAL_ADMIN_USERNAME` | `admin` | Your choice |
| `INITIAL_ADMIN_PASSWORD` | Min 10 chars, mixed case | Your choice (strong!) |
| `VITE_API_URL` | `https://your-domain.com/api` | Your domain |

---

## Verify It Works

```bash
# Check services are running
docker compose -f docker-compose.prod.yml ps

# Test API
curl https://your-domain.com/api/health

# Check logs if issues
docker compose logs -f
```

---

## Next Steps

1. **Log in**: https://your-domain.com with your admin credentials
2. **Create users**: Admin Panel → Users → Create User
3. **Configure news feeds**: Edit `backend/app/config/settings.py` if needed
4. **Set up backups**: Back up the `pg_data` volume regularly
5. **Read full docs**: See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed troubleshooting

---

## Common Issues

**Services won't start?**
```bash
docker compose logs
# Check .env is properly formatted
cat .env | grep -v "^#"
```

**Can't connect after starting?**
```bash
# Wait a few seconds, services take time to initialize
docker compose logs api
# Should show "Application startup complete"
```

**SSL certificate errors?**
```bash
# Verify certificate was created
docker exec finwatch-nginx certbot certificates

# If certificate doesn't show, run manually
docker exec finwatch-nginx certbot certonly --webroot \
  -w /var/www/certbot -d your-domain.com --email your@email.com
```

**Forgot admin password?**
```bash
# Create new admin via Postgres
docker exec -it finwatch-postgres psql -U finwatch -d finwatch
# DELETE FROM users WHERE username='admin';
# \q
# Restart API - will re-seed with INITIAL_ADMIN_PASSWORD from .env
docker compose restart api
```

---

## Support

- API documentation: http://localhost:8000/docs (replace localhost with your domain)
- Full deployment guide: [DEPLOYMENT.md](DEPLOYMENT.md)
- Issues? Check logs: `docker compose logs -f`
