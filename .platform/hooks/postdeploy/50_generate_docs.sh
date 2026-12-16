#!/bin/bash
set -e

echo "Generating SpectaQL API documentation..."

DOCS_DIR="/var/app/current/docs"
SPECTAQL_YML="/var/app/current/spectaql.yml"

# Verify that the gateway is responding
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

# Copy spectaql.yml into the container and adjust the URL
docker cp "$SPECTAQL_YML" current-gateway-1:/tmp/spectaql.yml
docker exec current-gateway-1 sh -c "sed 's|localhost:3010|localhost:3000|g' /tmp/spectaql.yml > /tmp/spectaql-local.yml && npx spectaql /tmp/spectaql-local.yml -t /tmp/docs"

# Copy generated docs to the host
docker cp current-gateway-1:/tmp/docs "$DOCS_DIR"

echo "API docs generated at $DOCS_DIR"
