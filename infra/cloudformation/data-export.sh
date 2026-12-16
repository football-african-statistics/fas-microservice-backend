#!/usr/bin/env bash
# Exporta los DATOS (no infraestructura) de la cuenta origen.
# CloudFormation no incluye objetos S3, filas de BD ni imagenes ECR:
# este script los guarda en disco para que puedas importarlos en la cuenta destino.
#
# Uso:
#   bash data-export.sh                      # solo S3 (solo lectura)
#   bash data-export.sh --with-snapshot      # ademas crea un snapshot de RDS (genera coste)
#   bash data-export.sh --with-images        # ademas descarga imagenes ECR (requiere docker)
#   bash data-export.sh --with-snapshot --with-images
set -euo pipefail

BASE="$(cd "$(dirname "$0")" && pwd)"
DATA="$BASE/data"
mkdir -p "$DATA/s3" "$DATA/ecr" "$DATA/rds"

SNAPSHOT=false; IMAGES=false
for a in "$@"; do
  case "$a" in
    --with-snapshot) SNAPSHOT=true ;;
    --with-images) IMAGES=true ;;
    *) echo "Opcion desconocida: $a" >&2; exit 1 ;;
  esac
done

echo "== Exportando objetos S3 (solo lectura) =="
for b in codepipeline-eu-west-3-e905d7c0fe0e-42eb-96c2-0ca331ad1801 \
         elasticbeanstalk-eu-west-3-456197019264 \
         fas-platform-media-456197019264; do
  echo "  $b"
  aws s3 sync "s3://$b" "$DATA/s3/$b" --region eu-west-3
done

echo "== Copiando configuraciones ya inventariadas =="
cp "$BASE/deep"/*.json "$DATA/" 2>/dev/null || true
cp "$BASE/raw"/*.json "$DATA/" 2>/dev/null || true

if [ "$SNAPSHOT" = true ]; then
  echo "== Creando snapshot manual de RDS fas-db =="
  aws rds create-db-snapshot \
    --db-instance-identifier fas-db \
    --db-snapshot-identifier fas-db-migration-snapshot \
    --region eu-west-3 --output json > "$DATA/rds/snapshot.json"
  echo "   Snapshot: fas-db-migration-snapshot"
  echo "   Para compartirlo con otra cuenta:"
  echo "   aws rds modify-db-snapshot-attribute --db-snapshot-identifier fas-db-migration-snapshot \\"
  echo "     --attribute-name restore --values-to-add <CUENTA_DESTINO> --region eu-west-3"
fi

if [ "$IMAGES" = true ]; then
  echo "== Descargando imagenes ECR =="
  command -v docker >/dev/null || { echo "docker no disponible" >&2; exit 1; }
  aws ecr get-login-password --region eu-west-3 | \
    docker login --username AWS --password-stdin 456197019264.dkr.ecr.eu-west-3.amazonaws.com
  for r in fas/geography fas/data-ingestion fas/build-cache fas/websocket fas/membership \
           fas/competitions fas-av-scanner fas/gateway fas/auth fas/teams fas/news; do
    tag=$(echo "$r" | tr '/' '_')
    echo "  $r:latest"
    docker pull "456197019264.dkr.ecr.eu-west-3.amazonaws.com/$r:latest"
    docker save "456197019264.dkr.ecr.eu-west-3.amazonaws.com/$r:latest" \
      -o "$DATA/ecr/$tag.tar"
  done
  echo "   Para importarlas en la cuenta destino:"
  echo "   docker load -i <archivo.tar>; docker tag ... <DEST>.dkr.ecr.eu-west-3.amazonaws.com/$r:latest; docker push ..."
fi

echo "== Valores NO exportados a proposito =="
echo "   - SecretString de fas/development (usar parametro NoEcho)"
echo "   - password de fas_dev (usar parametro NoEcho)"
echo "   - claves de acceso IAM de fas-backend / fasdev-admin"
echo "   - IP publicas de las EIP (se asignan nuevas)"
echo "== Datos guardados en $DATA =="
