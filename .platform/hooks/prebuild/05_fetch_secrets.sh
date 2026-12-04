#!/bin/bash
set -e

ENVIRONMENT="${ENVIRONMENT:-development}"
REGION="${AWS_REGION}"
SECRET_NAME="fas/${ENVIRONMENT}"

if [ -z "$REGION" ]; then
    echo "ERROR: AWS_REGION not set and unable to detect"
    exit 1
fi

echo "==> Environment: $ENVIRONMENT"
echo "==> Region: $REGION"
echo "==> Fetching secrets from: $SECRET_NAME"

if ! command -v aws &> /dev/null; then
  echo "ERROR: AWS CLI not found"
  exit 1
fi

SECRET_JSON=$(aws secretsmanager get-secret-value \
  --secret-id "$SECRET_NAME" \
  --region "$REGION" \
  --query SecretString \
  --output text)

if [ -z "$SECRET_JSON" ]; then
  echo "ERROR: Failed to fetch secret $SECRET_NAME"
  exit 1
fi

ENV_FILE="/var/app/staging/.env"

echo "$SECRET_JSON" | python3 -c "
import json, sys
data = json.load(sys.stdin)
with open('$ENV_FILE', 'w') as f:
    for k, v in data.items():
        v_str = str(v)
        if any(c in v_str for c in [' ', '\"', \"'\", '#', '\$']):
            f.write(f'{k}=\"{v_str}\"\n')
        else:
            f.write(f'{k}={v_str}\n')
    f.write('ENVIRONMENT=${ENVIRONMENT}\n')
    f.write('AWS_REGION=${REGION}\n')
"

cat >> "$ENV_FILE" <<EOF
AUTH_SERVICE_URL=http://auth:3001/graphql
GEOGRAPHY_SERVICE_URL=http://geography:3000/graphql
EOF

chmod 644 "$ENV_FILE"
echo "==> Secrets written to $ENV_FILE ($(wc -l < "$ENV_FILE") variables)"
