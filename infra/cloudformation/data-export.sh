#!/usr/bin/env bash
# Exports DATA (not infrastructure) from the source account.
# CloudFormation does not include S3 objects, DB rows, or ECR images:
# this script saves them to disk so you can import them into the destination account.
#
# Usage:
#   bash data-export.sh                      # S3 only (read-only)
#   bash data-export.sh --with-snapshot      # also creates an RDS snapshot (incurs cost)
#   bash data-export.sh --with-images        # also downloads ECR images (requires Docker)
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
    *) echo "Unknown option: $a" >&2; exit 1 ;;
  esac
done

echo "== Exporting S3 objects (read-only) =="
for b in codepipeline-eu-west-3-e905d7c0fe0e-42eb-96c2-0ca331ad1801 \
         elasticbeanstalk-eu-west-3-456197019264 \
         fas-platform-media-456197019264; do
  echo "  $b"
  aws s3 sync "s3://$b" "$DATA/s3/$b" --region eu-west-3
done

echo "== Copying already-inventoried configurations =="
cp "$BASE/deep"/*.json "$DATA/" 2>/dev/null || true
cp "$BASE/raw"/*.json "$DATA/" 2>/dev/null || true

if [ "$SNAPSHOT" = true ]; then
  echo "== Creating manual RDS snapshot of fas-db =="
  aws rds create-db-snapshot \
    --db-instance-identifier fas-db \
    --db-snapshot-identifier fas-db-migration-snapshot \
    --region eu-west-3 --output json > "$DATA/rds/snapshot.json"
  echo "   Snapshot: fas-db-migration-snapshot"
  echo "   To share it with another account:"
  echo "   aws rds modify-db-snapshot-attribute --db-snapshot-identifier fas-db-migration-snapshot \\"
  echo "     --attribute-name restore --values-to-add <DESTINATION_ACCOUNT> --region eu-west-3"
fi

if [ "$IMAGES" = true ]; then
  echo "== Downloading ECR images =="
  command -v docker >/dev/null || { echo "docker is not available" >&2; exit 1; }
  aws ecr get-login-password --region eu-west-3 | \
    docker login --username AWS --password-stdin 456197019264.dkr.ecr.eu-west-3.amazonaws.com
  for r in fas/geography fas/data-ingestion fas/build-cache fas/websocket fas/membership \
           fas/competitions fas-av-scanner fas/gateway fas/auth fas/teams fas/news fas/fascast; do
    tag=$(echo "$r" | tr '/' '_')
    echo "  $r:latest"
    docker pull "456197019264.dkr.ecr.eu-west-3.amazonaws.com/$r:latest"
    docker save "456197019264.dkr.ecr.eu-west-3.amazonaws.com/$r:latest" \
      -o "$DATA/ecr/$tag.tar"
  done
  echo "   To import them into the destination account:"
  echo "   docker load -i <file.tar>; docker tag ... <DEST>.dkr.ecr.eu-west-3.amazonaws.com/$r:latest; docker push ..."
fi

echo "== Values deliberately NOT exported =="
echo "   - SecretString of fas/development (use a NoEcho parameter)"
echo "   - fas_dev password (use a NoEcho parameter)"
echo "   - IAM access keys for fas-backend / fasdev-admin"
echo "   - Public IPs of the EIPs (new ones are allocated)"
echo "== Data saved in $DATA =="
