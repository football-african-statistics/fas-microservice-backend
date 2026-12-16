#!/usr/bin/env bash
set -Eeuo pipefail

# Runs TypeORM commands against a microservice's data-source.
#
# Usage:
#   bash tools/migrations/migrate.sh run auth-service
#   bash tools/migrations/migrate.sh revert auth-service
#   bash tools/migrations/migrate.sh generate auth-service AddSomething
#
# The database is taken from the service .env unless the corresponding
# POSTGRES_* variables are exported first.

ACTION="${1:-}"
SERVICE="${2:-}"
NAME="${3:-}"

case "$ACTION" in
  run|revert) ;;
  generate)
    if [[ -z "$NAME" ]]; then
      echo "Missing migration name: generate <service> <Name>" >&2
      exit 2
    fi
    ;;
  *) echo "Usage: $0 run|revert|generate <service> [Name]" >&2; exit 2 ;;
esac

if [[ -z "$SERVICE" ]]; then
  echo "Specify the microservice, for example: auth-service" >&2
  exit 2
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

export NODE_OPTIONS="${NODE_OPTIONS:--r tsconfig-paths/register}"
SERVICE_DIR="apps/$SERVICE"
if [[ ! -d "$SERVICE_DIR" ]]; then
  echo "$SERVICE_DIR does not exist" >&2
  exit 2
fi
cd "$SERVICE_DIR"
case "$ACTION" in
  run|revert)
    ../../node_modules/.bin/typeorm-ts-node-commonjs \
      -d src/infrastructure/persistence/data-source.ts \
      "migration:$ACTION"
    ;;
  generate)
    ../../node_modules/.bin/typeorm-ts-node-commonjs \
      -d src/infrastructure/persistence/data-source.ts \
      migration:generate "src/infrastructure/persistence/migrations/$NAME"
    ;;
esac
