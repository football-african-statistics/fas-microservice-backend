#!/usr/bin/env bash
#
# Construye la imagen de la Lambda AV, la sube a ECR y actualiza la función.
# Sirve también para REFRESCAR LAS FIRMAS: cada build ejecuta freshclam, así que
# re-ejecutar este script (p.ej. semanalmente vía cron/CI) hornea firmas frescas.
#
# Uso:
#   AWS_PROFILE=fas AWS_REGION=eu-west-3 ./deploy.sh
#
# Requiere: docker, aws cli. Idempotente: crea el repo ECR y la función si no
# existen, o actualiza el código de la función si ya existe.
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

echo "==> Account $ACCOUNT  Region $REGION  Image $IMAGE"

# 1. Repo ECR (crea si no existe)
aws ecr describe-repositories --profile "$PROFILE" --region "$REGION" --repository-names "$REPO" >/dev/null 2>&1 \
  || aws ecr create-repository --profile "$PROFILE" --region "$REGION" --repository-name "$REPO" >/dev/null

# 2. Login + build + push (plataforma amd64, requerido por Lambda)
aws ecr get-login-password --profile "$PROFILE" --region "$REGION" \
  | docker login --username AWS --password-stdin "$REGISTRY"
docker build --platform linux/amd64 -t "$IMAGE" "$(dirname "$0")"
docker push "$IMAGE"

# 3. Actualiza la función si existe; si no, la deja para create_lambda.sh
if aws lambda get-function --profile "$PROFILE" --region "$REGION" --function-name "$FUNCTION" >/dev/null 2>&1; then
  echo "==> Actualizando código de la función $FUNCTION"
  aws lambda update-function-code --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --image-uri "$IMAGE" >/dev/null
  echo "==> Hecho (firmas refrescadas en esta imagen)."
else
  echo "==> La función $FUNCTION no existe todavía."
  echo "    Imagen lista en ECR: $IMAGE"
  echo "    Ejecuta create_lambda.sh para crearla y conectar el trigger de S3."
fi
