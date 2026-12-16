#!/usr/bin/env bash
# Creates the 8 databases in the destination account's RDS instance.
# Usage:
#   PGPASSWORD='...' bash create-databases.sh <host> [port] [user] [initial-db]
set -euo pipefail
HOST="${1:?Usage: bash create-databases.sh <host> [port] [user] [db]}"
PORT="${2:-5432}"
USER="${3:-fas_dev}"
DB="${4:-postgres}"
BASE="$(cd "$(dirname "$0")" && pwd)"

: "${PGPASSWORD:?Set PGPASSWORD to the master password (NoEcho)}"

echo "Creating databases in $HOST:$PORT as $USER ..."
psql -h "$HOST" -p "$PORT" -U "$USER" -d "$DB" -v ON_ERROR_STOP=1 -f "$BASE/init-databases.sql"
echo "Available databases:"
psql -h "$HOST" -p "$PORT" -U "$USER" -d "$DB" -Atc \
  "SELECT datname FROM pg_database WHERE datname LIKE 'fas_%' ORDER BY 1"
