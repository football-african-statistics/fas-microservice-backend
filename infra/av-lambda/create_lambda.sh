#!/usr/bin/env bash
#
# Crea (una sola vez) el rol IAM, la función Lambda AV a partir de la imagen de
# ECR, el permiso de invocación para S3 y la notificación s3:ObjectCreated del
# bucket. Ejecuta deploy.sh ANTES (para que la imagen exista en ECR).
#
# Uso:
#   AWS_PROFILE=fas AWS_REGION=eu-west-3 ./create_lambda.sh
set -euo pipefail

PROFILE="${AWS_PROFILE:-fas}"
REGION="${AWS_REGION:-eu-west-3}"
REPO="${ECR_REPO:-fas-av-scanner}"
FUNCTION="${LAMBDA_NAME:-fas-av-scanner}"
ROLE_NAME="${LAMBDA_ROLE:-fas-av-scanner-role}"
BUCKET="${AV_BUCKET:-fas-platform-media}"

ACCOUNT=$(aws sts get-caller-identity --profile "$PROFILE" --query Account --output text)
REGISTRY="${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com"
IMAGE="${REGISTRY}/${REPO}:latest"
ROLE_ARN="arn:aws:iam::${ACCOUNT}:role/${ROLE_NAME}"

# 1. Rol de ejecución (crea si no existe) con trust de lambda.
if ! aws iam get-role --profile "$PROFILE" --role-name "$ROLE_NAME" >/dev/null 2>&1; then
  aws iam create-role --profile "$PROFILE" --role-name "$ROLE_NAME" \
    --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
  aws iam attach-role-policy --profile "$PROFILE" --role-name "$ROLE_NAME" \
    --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole >/dev/null
  # Permisos S3 acotados al bucket: leer, etiquetar, copiar (cuarentena) y borrar.
  aws iam put-role-policy --profile "$PROFILE" --role-name "$ROLE_NAME" \
    --policy-name fas-av-s3-access \
    --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"s3:GetObject\",\"s3:GetObjectTagging\",\"s3:PutObjectTagging\",\"s3:PutObject\",\"s3:DeleteObject\"],\"Resource\":\"arn:aws:s3:::${BUCKET}/*\"},{\"Effect\":\"Allow\",\"Action\":[\"s3:ListBucket\"],\"Resource\":\"arn:aws:s3:::${BUCKET}\"}]}" >/dev/null
  echo "==> Rol $ROLE_NAME creado. Esperando propagación IAM (10s)..."
  sleep 10
fi

# 2. Función Lambda (imagen de contenedor). 3GB RAM y 300s para firmas + escaneo.
if ! aws lambda get-function --profile "$PROFILE" --region "$REGION" --function-name "$FUNCTION" >/dev/null 2>&1; then
  aws lambda create-function --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" \
    --package-type Image \
    --code ImageUri="$IMAGE" \
    --role "$ROLE_ARN" \
    --timeout 300 \
    --memory-size 3008 \
    --ephemeral-storage Size=2048 \
    --environment "Variables={QUARANTINE_PREFIX=quarantine/,SKIP_PREFIXES=quarantine/\,textract-input/,MAX_BYTES=0,AV_EVENTS_QUEUE_URL=${AV_EVENTS_QUEUE_URL:-}}" >/dev/null
  echo "==> Función $FUNCTION creada."
  aws lambda wait function-active-v2 --profile "$PROFILE" --region "$REGION" --function-name "$FUNCTION"
fi

FUNCTION_ARN=$(aws lambda get-function --profile "$PROFILE" --region "$REGION" \
  --function-name "$FUNCTION" --query 'Configuration.FunctionArn' --output text)

# 3. Permiso para que S3 invoque la Lambda (idempotente).
aws lambda add-permission --profile "$PROFILE" --region "$REGION" \
  --function-name "$FUNCTION" \
  --statement-id s3invoke \
  --action lambda:InvokeFunction \
  --principal s3.amazonaws.com \
  --source-arn "arn:aws:s3:::${BUCKET}" \
  --source-account "$ACCOUNT" >/dev/null 2>&1 || echo "    (permiso s3invoke ya existía)"

# 4. Notificación del bucket: cualquier objeto nuevo dispara la Lambda.
#    OJO: esto REEMPLAZA la config de notificaciones del bucket. Si el bucket ya
#    tiene otras notificaciones, hay que fusionarlas manualmente.
aws s3api put-bucket-notification-configuration --profile "$PROFILE" --region "$REGION" \
  --bucket "$BUCKET" \
  --notification-configuration "{\"LambdaFunctionConfigurations\":[{\"LambdaFunctionArn\":\"${FUNCTION_ARN}\",\"Events\":[\"s3:ObjectCreated:*\"]}]}"

echo "==> Listo. La Lambda $FUNCTION escanea cada objeto nuevo de s3://${BUCKET}."

# ──────────────────────────────────────────────────────────────────────────────
# 5. Provisioned Concurrency (OBS-14): mitiga el cold-start de ClamAV (carga de
#    ~300 MB de firmas). Se publica una versión inmutable y un alias `torneo`;
#    la provisioned concurrency se fija sobre el alias.
#
#    Coste: la provisioned concurrency se cobra mientras PROVISIONED_CONCURRENCY>0.
#    Por eso el default es 0 (sin coste). Durante una ventana de torneo, súbela:
#      PROVISIONED_CONCURRENCY=3 ./create_lambda.sh
#    o directamente:
#      aws lambda put-provisioned-concurrency-config --function-name fas-av-scanner \
#        --qualifier torneo --provisioned-concurrent-executions 3
#    y al terminar el torneo vuelve a 0 (o borra la config) para no pagar de más.
# ──────────────────────────────────────────────────────────────────────────────
ALIAS="${LAMBDA_ALIAS:-torneo}"
PROVISIONED_CONCURRENCY="${PROVISIONED_CONCURRENCY:-0}"

echo "==> Publicando versión de $FUNCTION para provisioned concurrency..."
VERSION=$(aws lambda publish-version --profile "$PROFILE" --region "$REGION" \
  --function-name "$FUNCTION" --query 'Version' --output text)
echo "    versión publicada: $VERSION"

if aws lambda get-alias --profile "$PROFILE" --region "$REGION" \
     --function-name "$FUNCTION" --name "$ALIAS" >/dev/null 2>&1; then
  aws lambda update-alias --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --name "$ALIAS" --function-version "$VERSION" >/dev/null
else
  aws lambda create-alias --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --name "$ALIAS" --function-version "$VERSION" >/dev/null
fi
echo "    alias '$ALIAS' -> versión $VERSION"

if [ "$PROVISIONED_CONCURRENCY" -gt 0 ]; then
  aws lambda put-provisioned-concurrency-config --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --qualifier "$ALIAS" \
    --provisioned-concurrent-executions "$PROVISIONED_CONCURRENCY" >/dev/null
  echo "    provisioned concurrency = $PROVISIONED_CONCURRENCY en el alias '$ALIAS'"
else
  # Sin coste: deja limpia la config si existía de una corrida anterior.
  aws lambda delete-provisioned-concurrency-config --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --qualifier "$ALIAS" >/dev/null 2>&1 || true
  echo "    provisioned concurrency = 0 (sin coste; súbela en ventanas de torneo)"
fi

echo "==> OBS-14 listo: versión inmutable + alias '$ALIAS' para provisioned concurrency."
