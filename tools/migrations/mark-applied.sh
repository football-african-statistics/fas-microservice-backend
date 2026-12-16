#!/usr/bin/env bash
set -Eeuo pipefail

# Marks migrations present in a service's code as applied.
# Usage: bash tools/migrations/mark-applied.sh <service>
#
# Useful for adopting the baseline in databases whose schema already existed due to
# synchronize/imports. It does not run DDL.

SERVICE="${1:-}"
if [[ -z "$SERVICE" ]]; then
  echo "Usage: $0 <service>" >&2
  exit 2
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SERVICE_DIR="$ROOT/apps/$SERVICE"
if [[ ! -d "$SERVICE_DIR" ]]; then
  echo "$SERVICE_DIR does not exist" >&2
  exit 2
fi

cd "$SERVICE_DIR"
export NODE_PATH="$ROOT/node_modules/.pnpm/node_modules${NODE_PATH:+:$NODE_PATH}"
node -r ts-node/register -r tsconfig-paths/register \
  "$ROOT/tools/migrations/mark-applied.ts" \
  src/infrastructure/persistence/data-source.ts