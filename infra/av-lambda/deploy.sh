#!/usr/bin/env bash
#
# Builds the AV Lambda image, pushes it to ECR, and updates the function.
# It also serves to REFRESH SIGNATURES: every build runs freshclam, so
# re-running this script (for example weekly via cron/CI) bakes in fresh signatures.
#
# Usage:
#   AWS_PROFILE=fas AWS_REGION=eu-west-3 ./deploy.sh
#
# Requires: docker, aws cli. Idempotent: creates the ECR repo and the function
# if they do not exist, or updates the function code if it already exists.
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

# 1. ECR repository (create if it does not exist)
aws ecr describe-repositories --profile "$PROFILE" --region "$REGION" --repository-names "$REPO" >/dev/null 2>&1 \
  || aws ecr create-repository --profile "$PROFILE" --region "$REGION" --repository-name "$REPO" >/dev/null

# 2. Login + build + push (amd64 platform, required by Lambda)
aws ecr get-login-password --profile "$PROFILE" --region "$REGION" \
  | docker login --username AWS --password-stdin "$REGISTRY"
docker build --platform linux/amd64 -t "$IMAGE" "$(dirname "$0")"
docker push "$IMAGE"

# 3. Update the function if it exists; otherwise leave it for create_lambda.sh
if aws lambda get-function --profile "$PROFILE" --region "$REGION" --function-name "$FUNCTION" >/dev/null 2>&1; then
  echo "==> Updating function code for $FUNCTION"
  aws lambda update-function-code --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --image-uri "$IMAGE" >/dev/null
  echo "==> Done (signatures refreshed in this image)."
else
  echo "==> Function $FUNCTION does not exist yet."
  echo "    Image ready in ECR: $IMAGE"
  echo "    Run create_lambda.sh to create it and connect the S3 trigger."
fi
