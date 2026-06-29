#!/bin/bash
# Run ONCE from ~/finwatch/ on first deployment to issue the SSL certificate.
# Usage:  bash nginx/init-ssl.sh

set -e

DOMAIN="finwatch.tlms.live"
EMAIL="zakianaswabu@gmail.com"
CERT_DIR="./nginx/certbot/conf/live/$DOMAIN"

echo "=== Step 1: Creating directories ==="
sudo mkdir -p "./nginx/certbot/conf"
sudo mkdir -p "./nginx/certbot/www"
sudo chown -R "$USER:$USER" "./nginx"

echo "=== Step 2: Creating temporary self-signed cert so Nginx can start ==="
mkdir -p "$CERT_DIR"
openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
  -keyout "$CERT_DIR/privkey.pem" \
  -out    "$CERT_DIR/fullchain.pem" \
  -subj   "/CN=localhost" 2>/dev/null
echo "    Temporary cert created."

echo "=== Step 3: Starting Nginx ==="
docker compose -f docker-compose.prod.yml up -d nginx
sleep 5

echo "=== Step 4: Requesting Let's Encrypt certificate ==="
echo "    Certbot will verify domain ownership via Nginx on port 80..."
docker compose -f docker-compose.prod.yml run --rm certbot \
  certonly --webroot \
  --webroot-path=/var/www/certbot \
  -d "$DOMAIN" \
  --email "$EMAIL" \
  --agree-tos \
  --no-eff-email \
  --force-renewal

echo "=== Step 5: Reloading Nginx with real certificate ==="
docker compose -f docker-compose.prod.yml exec nginx nginx -s reload

echo ""
echo "======================================================"
echo "  SSL certificate issued successfully!"
echo "  https://$DOMAIN is ready."
echo "======================================================"
