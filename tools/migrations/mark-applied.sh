#!/usr/bin/env bash
set -Eeuo pipefail

# Marca como aplicadas las migraciones presentes en el codigo de un servicio.
# Uso: bash tools/migrations/mark-applied.sh <servicio>
#
# Util para adoptar el baseline en BDs cuyo esquema ya existia por
# synchronize/importaciones. No ejecuta DDL.

SERVICE="${1:-}"
if [[ -z "$SERVICE" ]]; then
  echo "Uso: $0 <servicio>" >&2
  exit 2
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SERVICE_DIR="$ROOT/apps/$SERVICE"
if [[ ! -d "$SERVICE_DIR" ]]; then
  echo "No existe $SERVICE_DIR" >&2
  exit 2
fi

cd "$SERVICE_DIR"
export NODE_PATH="$ROOT/node_modules/.pnpm/node_modules${NODE_PATH:+:$NODE_PATH}"
node -r ts-node/register -r tsconfig-paths/register \
  "$ROOT/tools/migrations/mark-applied.ts" \
  src/infrastructure/persistence/data-source.ts