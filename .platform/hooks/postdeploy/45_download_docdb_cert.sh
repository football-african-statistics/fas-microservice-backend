#!/bin/bash
set -e

CERT_PATH="/etc/ssl/certs/global-bundle.pem"

if [ -f "$CERT_PATH" ]; then
  echo "DocumentDB certificate already exists at $CERT_PATH"
  exit 0
fi

echo "Downloading DocumentDB global certificate bundle..."

wget -q https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
  -O "$CERT_PATH"

chmod 644 "$CERT_PATH"
echo "DocumentDB certificate downloaded to $CERT_PATH"
