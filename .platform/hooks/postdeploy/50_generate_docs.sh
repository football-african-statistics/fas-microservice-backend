#!/bin/bash
set -e

echo "Generating SpectaQL API documentation..."

DOCS_DIR="/var/app/current/docs"

# Verificar que el gateway está respondiendo
MAX_RETRIES=10
RETRY=0
until curl -sf -X POST http://localhost:3000/graphql -H 'Content-Type: application/json' -d '{"query":"{__typename}"}' > /dev/null 2>&1; do
  RETRY=$((RETRY + 1))
  if [ $RETRY -ge $MAX_RETRIES ]; then
    echo "WARNING: Gateway not responding, skipping docs generation"
    exit 0
  fi
  echo "Waiting for gateway... ($RETRY/$MAX_RETRIES)"
  sleep 3
done

# Instalar spectaql si no existe
if ! command -v npx &> /dev/null; then
  echo "npx not available, skipping docs generation"
  exit 0
fi

# Generar docs estáticos apuntando al gateway local
cd /var/app/current
npx spectaql spectaql.yml -t "$DOCS_DIR" \
  -C introspection.url=http://localhost:3000/graphql 2>&1 || {
  echo "WARNING: SpectaQL generation failed, skipping"
  exit 0
}

echo "API docs generated at $DOCS_DIR"
