#!/usr/bin/env bash
# Crea las 7 bases de datos en el RDS de la cuenta destino.
# Uso:
#   PGPASSWORD='...' bash create-databases.sh <host> [puerto] [usuario] [bd-inicial]
set -euo pipefail
HOST="${1:?Uso: bash create-databases.sh <host> [puerto] [usuario] [bd]}"
PORT="${2:-5432}"
USER="${3:-fas_dev}"
DB="${4:-postgres}"
BASE="$(cd "$(dirname "$0")" && pwd)"

: "${PGPASSWORD:?Define PGPASSWORD con la contraseña maestra (NoEcho)}"

echo "Creando bases en $HOST:$PORT como $USER ..."
psql -h "$HOST" -p "$PORT" -U "$USER" -d "$DB" -v ON_ERROR_STOP=1 -f "$BASE/init-databases.sql"
echo "Bases disponibles:"
psql -h "$HOST" -p "$PORT" -U "$USER" -d "$DB" -Atc \
  "SELECT datname FROM pg_database WHERE datname LIKE 'fas_%' ORDER BY 1"
