#!/usr/bin/env bash
set -Eeuo pipefail

# Ejecuta comandos de TypeORM contra el data-source de un microservicio.
#
# Uso:
#   bash tools/migrations/migrate.sh run auth-service
#   bash tools/migrations/migrate.sh revert auth-service
#   bash tools/migrations/migrate.sh generate auth-service AddSomething
#
# La BD se toma del .env del servicio salvo que se exporten antes las
# variables POSTGRES_* correspondientes.

ACTION="${1:-}"
SERVICE="${2:-}"
NAME="${3:-}"

case "$ACTION" in
  run|revert) ;;
  generate)
    if [[ -z "$NAME" ]]; then
      echo "Falta el nombre de la migracion: generate <servicio> <Nombre>" >&2
      exit 2
    fi
    ;;
  *) echo "Uso: $0 run|revert|generate <servicio> [Nombre]" >&2; exit 2 ;;
esac

if [[ -z "$SERVICE" ]]; then
  echo "Indica el microservicio, por ejemplo: auth-service" >&2
  exit 2
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

export NODE_OPTIONS="${NODE_OPTIONS:--r tsconfig-paths/register}"
SERVICE_DIR="apps/$SERVICE"
if [[ ! -d "$SERVICE_DIR" ]]; then
  echo "No existe $SERVICE_DIR" >&2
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
