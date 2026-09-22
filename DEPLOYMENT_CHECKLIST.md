# Deployment Checklist

Use this checklist to ensure all steps are completed before deploying FinWatch.

## Pre-Deployment (Preparation)

- [ ] Server is running Ubuntu 20.04+ or Debian 11+
- [ ] You have SSH access to the server
- [ ] You own a domain name
- [ ] Domain DNS is pointing to your server IP
- [ ] You have a Groq API key (get free one at https://console.groq.com)
- [ ] You have read [README.md](README.md) to understand the architecture
- [ ] You have Docker and Docker Compose installed on your server

## Configuration (Before Starting Services)

- [ ] Clone repository: `git clone <url> /opt/finwatch && cd /opt/finwatch`
- [ ] Copy environment template: `cp .env.example .env`
- [ ] Generate `POSTGRES_PASSWORD`: `openssl rand -base64 32`
- [ ] Generate `JWT_SECRET`: `openssl rand -hex 32`
- [ ] Generate `INITIAL_ADMIN_PASSWORD`: `openssl rand -base64 16`
- [ ] Set `INITIAL_ADMIN_USERNAME` (e.g., "admin")
- [ ] Set `GROQ_API_KEY` (from https://console.groq.com)
- [ ] Set `VITE_API_URL` to `https://your-domain.com/api`
- [ ] Edit `.env` with all values above
- [ ] Edit `nginx/nginx.conf` and replace `finwatch.tlms.live` with your domain (2 places: lines 23, 37)
- [ ] Create SSL certificate directories:
  ```bash
  mkdir -p nginx/certbot/{conf,www}
  chmod -R 755 nginx/certbot
  ```

## Startup (First Run)

- [ ] Start services: `docker compose -f docker-compose.prod.yml up -d`
- [ ] Wait 30-60 seconds for services to initialize
- [ ] Verify services are healthy:
  ```bash
  docker compose -f docker-compose.prod.yml ps
  # All should show "healthy" or "running"
  ```
- [ ] Test API health: `curl http://localhost:8000/health`
- [ ] Check logs for errors: `docker compose logs`

## SSL Certificate

- [ ] Obtain Let's Encrypt certificate:
  ```bash
  docker exec finwatch-nginx certbot certonly --webroot \
    -w /var/www/certbot \
    -d your-domain.com \
    --email your@email.com \
    --agree-tos \
    --non-interactive
  ```
- [ ] Verify certificate created: `docker exec finwatch-nginx certbot certificates`
- [ ] If successful, you should see "cert name: your-domain.com"
- [ ] Restart Nginx: `docker compose -f docker-compose.prod.yml restart nginx`
- [ ] Wait 30 seconds for Nginx to reload
- [ ] Test HTTPS: `curl https://your-domain.com/api/health`
- [ ] Verify HTTP redirects to HTTPS: `curl -I http://your-domain.com`

## Verification (After Deployment)

- [ ] Open `https://your-domain.com` in browser
- [ ] Verify page loads (not 502 error)
- [ ] Log in with credentials from `.env`:
  - [ ] Username: `INITIAL_ADMIN_USERNAME`
  - [ ] Password: `INITIAL_ADMIN_PASSWORD`
- [ ] Verify dashboard loads with no errors
- [ ] Check API documentation at `https://your-domain.com/api/docs`
- [ ] Verify database is populated with articles (may take 5+ minutes)

## Security Hardening

- [ ] Change admin password after first login:
  - [ ] Click username (top-right)
  - [ ] Select "Change Password"
  - [ ] Set a new strong password
- [ ] Create additional user accounts via Admin Panel:
  - [ ] Go to Admin Panel → Users
  - [ ] Create accounts for each team member
  - [ ] Assign appropriate roles (Senior Analyst, Risk Officer)
- [ ] Review firewall rules:
  - [ ] Only ports 80 (HTTP) and 443 (HTTPS) are exposed
  - [ ] SSH is restricted to known IPs (optional but recommended)
  - [ ] All other ports are blocked
- [ ] Check that `.env` is NOT committed to git: `git status`

## Backups & Maintenance

- [ ] Create initial database backup:
  ```bash
  docker exec finwatch-postgres pg_dump -U finwatch finwatch > backup_$(date +%Y%m%d).sql
  ```
- [ ] Store backup in safe location (encrypted, off-server)
- [ ] Set up automated backups (cron job or cloud storage)
- [ ] Document backup/restore procedure
- [ ] Plan for SSL certificate renewal (Certbot auto-renews 30 days before expiration)
- [ ] Subscribe to Groq API status updates (https://groq.status.page)

## Post-Deployment

- [ ] Document your deployment:
  - [ ] Server IP and domain name
  - [ ] Admin username (not password!)
  - [ ] How to access logs: `docker compose logs -f`
  - [ ] How to restart: `docker compose -f docker-compose.prod.yml restart`
  - [ ] Backup location and frequency
  
- [ ] Set up monitoring/alerting (optional):
  - [ ] Monitor `https://your-domain.com/api/health` every 5 minutes
  - [ ] Alert if status is not 200 OK
  - [ ] Log application errors: `docker compose logs api | grep ERROR`

- [ ] Communicate access to team:
  - [ ] Share FinWatch URL: `https://your-domain.com`
  - [ ] Share user credentials (username only, not password!)
  - [ ] Document how to reset password
  - [ ] Document how to contact IT if locked out

## Troubleshooting

If something isn't working, check these in order:

1. **Services won't start?**
   - [ ] Check logs: `docker compose logs`
   - [ ] Verify `.env` has no syntax errors: `cat .env | grep -v "^#"`
   - [ ] Verify required env vars are set: `grep "^[^#]" .env | wc -l`

2. **Can't reach website?**
   - [ ] Check DNS: `nslookup your-domain.com` should resolve to your server IP
   - [ ] Check firewall: `sudo ufw allow 80/tcp && sudo ufw allow 443/tcp`
   - [ ] Check Nginx: `docker compose logs nginx`

3. **SSL certificate errors?**
   - [ ] Check certificate: `docker exec finwatch-nginx certbot certificates`
   - [ ] Check permissions: `ls -la nginx/certbot/conf/live/`
   - [ ] Try manual renewal: `docker exec finwatch-nginx certbot renew --force-renewal`

4. **Can't log in?**
   - [ ] Verify admin username/password in `.env`
   - [ ] Check API logs: `docker compose logs api`
   - [ ] Verify database has users: `docker exec finwatch-postgres psql -U finwatch -d finwatch -c "SELECT * FROM users;"`

5. **No articles showing?**
   - [ ] Wait 5+ minutes (scheduler runs every 5 minutes)
   - [ ] Verify Groq API key is correct
   - [ ] Check scheduler logs: `docker compose logs scheduler`
   - [ ] Check processor logs: `docker compose logs processor`

---

## Support Resources

- [README.md](README.md) - Project overview and quick start
- [DEPLOYMENT.md](DEPLOYMENT.md) - Detailed deployment guide
- [QUICKSTART.md](QUICKSTART.md) - Quick reference
- [backend/README_API.md](backend/README_API.md) - API documentation
- [CHANGES.md](CHANGES.md) - Summary of changes made

---

## Sign-Off

When all items are complete:

- [ ] Date deployed: _______________
- [ ] Deployed by: _______________
- [ ] Server/domain: _______________
- [ ] Backup location: _______________
- [ ] Any issues encountered: _______________
