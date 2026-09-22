# FinWatch Deployment Guide

Step-by-step instructions for deploying FinWatch to your own server.

## Prerequisites

- Linux server (Ubuntu 20.04+, Debian 11+, or similar)
- Domain name with DNS pointing to your server
- Groq API key (free tier available: https://console.groq.com)
- SSH access to the server

## Step 1: Server Setup

SSH into your server and install Docker:

```bash
# Update package lists
sudo apt update

# Install Docker and Docker Compose
sudo apt install -y docker.io docker-compose git

# Allow your user to run Docker without sudo
sudo usermod -aG docker $USER
newgrp docker

# Verify installation
docker --version
docker-compose --version
```

## Step 2: Clone Repository

```bash
# Clone the repository
git clone <your-repo-url> /opt/finwatch
cd /opt/finwatch

# Copy environment template
cp .env.example .env
```

## Step 3: Generate Secure Credentials

```bash
# Generate strong random passwords and secrets
POSTGRES_PASSWORD=$(openssl rand -base64 32)
JWT_SECRET=$(openssl rand -hex 32)
ADMIN_PASSWORD=$(openssl rand -base64 16)

echo "POSTGRES_PASSWORD=$POSTGRES_PASSWORD"
echo "JWT_SECRET=$JWT_SECRET"
echo "ADMIN_PASSWORD=$ADMIN_PASSWORD"
```

Save these values—you'll need them for the next step.

## Step 4: Configure Environment

Edit `.env` in your editor:

```bash
nano .env
```

Update these required values:

```bash
# Paste the values from Step 3
POSTGRES_PASSWORD=<generated-password>
JWT_SECRET=<generated-hex-string>
INITIAL_ADMIN_USERNAME=admin
INITIAL_ADMIN_PASSWORD=<generated-password>

# Get a free Groq API key from https://console.groq.com
GROQ_API_KEY=gsk_xxxxx...

# Your domain with /api path (for browser requests)
# Replace example.com with your actual domain
VITE_API_URL=https://example.com/api
```

## Step 5: Update Nginx Configuration

Edit `nginx/nginx.conf` and replace the domain in two places:

```bash
nano nginx/nginx.conf
```

Find these lines and replace `finwatch.tlms.live` with your domain:

**Line 23** (HTTP server block):
```nginx
server_name your-domain.com;  # Change this
```

**Line 37** (HTTPS server block):
```nginx
server_name your-domain.com;  # Change this
```

The certificate paths (lines 39-40) will be automatically managed by Certbot.

## Step 6: Create Directories for SSL Certificates

```bash
mkdir -p nginx/certbot/conf nginx/certbot/www
chmod -R 755 nginx/certbot
```

## Step 7: Start Services (Without SSL First)

Before Certbot can issue a certificate, we need to start with plain HTTP:

```bash
# Temporarily disable HTTPS in docker-compose.prod.yml by commenting out the certbot service
# Edit docker-compose.prod.yml and comment out the certbot block:
nano docker-compose.prod.yml

# Start services without Certbot
docker compose -f docker-compose.prod.yml up -d
```

Wait for services to be healthy:

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs api  # Watch for startup
```

## Step 8: Obtain SSL Certificate

Once services are running:

```bash
# Get SSL certificate from Let's Encrypt
docker exec finwatch-nginx certbot certonly --webroot \
  -w /var/www/certbot \
  -d your-domain.com \
  -d www.your-domain.com \
  --email your-email@example.com \
  --agree-tos \
  --non-interactive

# If successful, you should see:
# Successfully received certificate.
# Certificate is saved at: /etc/letsencrypt/live/your-domain.com/fullchain.pem
```

## Step 9: Enable SSL and Restart

Uncomment the Certbot service in `docker-compose.prod.yml` and restart:

```bash
nano docker-compose.prod.yml  # Uncomment the certbot block

# Restart services with SSL
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d
```

Verify services are running:

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs nginx
```

## Step 10: Test the Deployment

```bash
# Test HTTP -> HTTPS redirect
curl -I http://your-domain.com

# Test API health
curl -I https://your-domain.com/api/health

# Test frontend
# Open https://your-domain.com in your browser
```

If SSL certificate warnings appear, wait a few minutes for Nginx to reload.

## Step 11: First Login

1. Open `https://your-domain.com` in your browser
2. Log in with:
   - **Username**: The value you set for `INITIAL_ADMIN_USERNAME` (default: `admin`)
   - **Password**: The value you set for `INITIAL_ADMIN_PASSWORD`

3. Once logged in, go to **Admin Panel** to create additional user accounts

## 🔒 Post-Deployment Security

### Update Admin Password Immediately
After first login, change the admin password:
1. Click your username (top-right)
2. Select "Change Password"
3. Enter a new strong password

### Create Additional Users
1. Go to Admin Panel → Users
2. Click "Create User"
3. Assign appropriate roles (Senior Analyst, Risk Officer, etc.)

### Monitor Logs
```bash
# Watch all service logs
docker compose -f docker-compose.prod.yml logs -f

# Watch specific service
docker compose -f docker-compose.prod.yml logs -f api
docker compose -f docker-compose.prod.yml logs -f postgres
```

### Backup Database
```bash
# Create a database backup
docker exec finwatch-postgres pg_dump -U finwatch finwatch > backup_$(date +%Y%m%d_%H%M%S).sql

# To restore later:
# docker exec -i finwatch-postgres psql -U finwatch finwatch < backup_*.sql
```

### Automatic SSL Renewal
Certbot automatically renews certificates 30 days before expiration. Check renewal logs:

```bash
docker compose -f docker-compose.prod.yml logs certbot
```

## Troubleshooting

### Services fail to start
```bash
# Check logs for error messages
docker compose -f docker-compose.prod.yml logs

# Verify .env is properly formatted
cat .env | grep -v "^#" | grep "="
```

### Database connection error
```bash
# Ensure Postgres is healthy
docker compose -f docker-compose.prod.yml logs postgres

# Check database exists
docker exec finwatch-postgres psql -U finwatch -l
```

### SSL certificate issues
```bash
# Check certificate status
docker exec finwatch-nginx certbot certificates

# Manual renewal if needed
docker exec finwatch-nginx certbot renew --force-renewal

# Restart Nginx after renewal
docker compose -f docker-compose.prod.yml restart nginx
```

### API returning 502 Bad Gateway
```bash
# API service may not be healthy yet
docker compose -f docker-compose.prod.yml logs api

# Restart the API
docker compose -f docker-compose.prod.yml restart api
```

## Maintenance

### Update to Latest Version
```bash
cd /opt/finwatch
git pull origin main
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d
```

### View Database
```bash
# Connect to Postgres directly
docker exec -it finwatch-postgres psql -U finwatch -d finwatch

# List tables
\dt

# Exit
\q
```

## Support

For issues or questions:
1. Check logs: `docker compose logs`
2. Verify all required env vars are set in `.env`
3. Ensure your domain DNS is properly configured
4. Check firewall allows ports 80 and 443
