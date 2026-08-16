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

echo "Generating multi-domain Nginx configuration for Docker services"

GATEWAY_PORT="${GATEWAY_PORT:-3000}"
AUTH_PORT="${AUTH_SERVICE_PORT:-3001}"
GEOGRAPHY_PORT="${GEOGRAPHY_SERVICE_PORT:-3002}"
WEBSOCKET_PORT="${WEBSOCKET_SERVICE_PORT:-3006}"

declare -A DOMAIN_MAP
[ -n "$GATEWAY_DOMAIN" ] && DOMAIN_MAP["$GATEWAY_DOMAIN"]="$GATEWAY_PORT"
[ -n "$AUTH_SERVICE_DOMAIN" ] && DOMAIN_MAP["$AUTH_SERVICE_DOMAIN"]="$AUTH_PORT"
[ -n "$GEOGRAPHY_SERVICE_DOMAIN" ] && DOMAIN_MAP["$GEOGRAPHY_SERVICE_DOMAIN"]="$GEOGRAPHY_PORT"
[ -n "$WEBSOCKET_DOMAIN" ] && DOMAIN_MAP["$WEBSOCKET_DOMAIN"]="$WEBSOCKET_PORT"

if [ ${#DOMAIN_MAP[@]} -eq 0 ]; then
  echo "No domains configured, skipping nginx config"
  exit 0
fi

NGINX_CONF=""

for domain in "${!DOMAIN_MAP[@]}"; do
  port="${DOMAIN_MAP[$domain]}"
  name="${domain%%.*}"
  CERT="/etc/letsencrypt/live/${domain}/fullchain.pem"

  # Upstream
  NGINX_CONF+="upstream ${name} {
    server 127.0.0.1:${port};
}

"

  if [ -f "$CERT" ]; then
    # HTTPS con redirect
    NGINX_CONF+="server {
    listen 80;
    server_name ${domain};
    location / { return 301 https://\$host\$request_uri; }
}

server {
    listen 443 ssl;
    server_name ${domain};

    ssl_certificate /etc/letsencrypt/live/${domain}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${domain}/privkey.pem;

    client_max_body_size 50M;

    location /docs {
        alias /var/app/current/docs;
        index index.html;
    }

    location / {
        proxy_pass http://${name};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}

"
  else
    echo "WARNING: SSL cert not found for ${domain}, using HTTP only"
    NGINX_CONF+="server {
    listen 80;
    server_name ${domain};

    client_max_body_size 50M;

    location /docs {
        alias /var/app/current/docs;
        index index.html;
    }

    location / {
        proxy_pass http://${name};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}

"
  fi
done

echo "$NGINX_CONF" | sudo tee /etc/nginx/conf.d/proxy.conf > /dev/null

# Aumentar hash bucket size para dominios largos
echo "server_names_hash_bucket_size 128;" | sudo tee /etc/nginx/conf.d/00_hash_bucket.conf > /dev/null

if sudo nginx -t 2>&1; then
  sudo service nginx restart
  echo "Nginx configuration updated and restarted."
else
  echo "ERROR: Nginx config test failed"
  cat /etc/nginx/conf.d/proxy.conf
  exit 1
fi
