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

# Proxy opcional del OCR serverless (Modal). Oculta el hostname del workspace
# detrás de un dominio propio. Se activa con OCR_PROXY_DOMAIN y OCR_UPSTREAM.
if [ -n "$OCR_PROXY_DOMAIN" ] && [ -n "$OCR_UPSTREAM" ]; then
  echo "Adding OCR proxy for ${OCR_PROXY_DOMAIN} -> ${OCR_UPSTREAM}"
  OCR_CERT="/etc/letsencrypt/live/${OCR_PROXY_DOMAIN}/fullchain.pem"
  OCR_UPSTREAM_HOST="${OCR_UPSTREAM#https://}"
  OCR_UPSTREAM_HOST="${OCR_UPSTREAM_HOST#http://}"
  OCR_UPSTREAM_HOST="${OCR_UPSTREAM_HOST%%/*}"

  if [ -f "$OCR_CERT" ]; then
    NGINX_CONF+="server {
    listen 80;
    server_name ${OCR_PROXY_DOMAIN};
    location / { return 301 https://\$host\$request_uri; }
}

server {
    listen 443 ssl;
    server_name ${OCR_PROXY_DOMAIN};

    ssl_certificate /etc/letsencrypt/live/${OCR_PROXY_DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${OCR_PROXY_DOMAIN}/privkey.pem;

    client_max_body_size 50M;

    location / {
        proxy_pass ${OCR_UPSTREAM};
        proxy_http_version 1.1;
        proxy_set_header Host ${OCR_UPSTREAM_HOST};
        proxy_set_header Authorization \$http_authorization;
        proxy_ssl_server_name on;
        proxy_ssl_name ${OCR_UPSTREAM_HOST};
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}

"
  else
    echo "WARNING: SSL cert not found for ${OCR_PROXY_DOMAIN}, using HTTP only"
    NGINX_CONF+="server {
    listen 80;
    server_name ${OCR_PROXY_DOMAIN};

    client_max_body_size 50M;

    location / {
        proxy_pass ${OCR_UPSTREAM};
        proxy_http_version 1.1;
        proxy_set_header Host ${OCR_UPSTREAM_HOST};
        proxy_set_header Authorization \$http_authorization;
        proxy_ssl_server_name on;
        proxy_ssl_name ${OCR_UPSTREAM_HOST};
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}

"
  fi
fi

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
