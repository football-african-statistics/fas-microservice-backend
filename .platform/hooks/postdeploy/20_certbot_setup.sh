#!/bin/bash
set -e

# Cargar variables de entorno
ENV_FILE="/var/app/current/.env"
if [ -f "$ENV_FILE" ]; then
  set -a
  source "$ENV_FILE"
  set +a
else
  echo "WARNING: .env file not found at $ENV_FILE"
  exit 0
fi

# Solo configurar SSL si hay dominios definidos
if [ -z "$GATEWAY_DOMAIN" ]; then
  echo "GATEWAY_DOMAIN not set, skipping SSL setup"
  exit 0
fi

DOMAINS=()
[ -n "$GATEWAY_DOMAIN" ] && DOMAINS+=("$GATEWAY_DOMAIN")
[ -n "$AUTH_SERVICE_DOMAIN" ] && DOMAINS+=("$AUTH_SERVICE_DOMAIN")
[ -n "$GEOGRAPHY_SERVICE_DOMAIN" ] && DOMAINS+=("$GEOGRAPHY_SERVICE_DOMAIN")
[ -n "$WEBSOCKET_DOMAIN" ] && DOMAINS+=("$WEBSOCKET_DOMAIN")
[ -n "$OCR_PROXY_DOMAIN" ] && DOMAINS+=("$OCR_PROXY_DOMAIN")

NEEDS_CERT=false
for domain in "${DOMAINS[@]}"; do
  CERT="/etc/letsencrypt/live/${domain}/fullchain.pem"
  if [ ! -f "$CERT" ] || ! openssl x509 -checkend 2592000 -noout -in "$CERT" 2>/dev/null; then
    echo "Certificate missing or expiring soon for: $domain"
    NEEDS_CERT=true
    break
  fi
done

if [ "$NEEDS_CERT" = false ]; then
  echo "All SSL certificates are valid, skipping certbot"
  exit 0
fi

echo "Obtaining SSL certificates..."
sudo fuser -k 80/tcp 2>/dev/null || true
sudo fuser -k 443/tcp 2>/dev/null || true
sudo service nginx stop 2>/dev/null || true

CERTBOT_EMAIL="${CERTBOT_EMAIL:-fabiananillo@gmail.com}"

for domain in "${DOMAINS[@]}"; do
  CERT="/etc/letsencrypt/live/${domain}/fullchain.pem"
  if [ ! -f "$CERT" ] || ! openssl x509 -checkend 2592000 -noout -in "$CERT" 2>/dev/null; then
    echo "Obtaining SSL certificate for: $domain"
    sudo /usr/bin/certbot certonly \
      --standalone \
      -d "$domain" \
      --non-interactive \
      --agree-tos \
      --email "$CERTBOT_EMAIL" || echo "WARNING: Failed to obtain cert for $domain"
  else
    echo "Certificate for $domain is still valid, skipping"
  fi
done

echo "SSL certificates setup complete"
