#!/usr/bin/env bash
#
# Creates (once) the IAM role, the AV Lambda function from the ECR image,
# the S3 invocation permission, and the bucket's s3:ObjectCreated notification.
# Run deploy.sh FIRST so the image exists in ECR.
#
# Usage:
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

# 1. Execution role (create if it does not exist) with Lambda trust.
if ! aws iam get-role --profile "$PROFILE" --role-name "$ROLE_NAME" >/dev/null 2>&1; then
  aws iam create-role --profile "$PROFILE" --role-name "$ROLE_NAME" \
    --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
  aws iam attach-role-policy --profile "$PROFILE" --role-name "$ROLE_NAME" \
    --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole >/dev/null
  # S3 permissions scoped to the bucket: read, tag, copy (quarantine), and delete.
  aws iam put-role-policy --profile "$PROFILE" --role-name "$ROLE_NAME" \
    --policy-name fas-av-s3-access \
    --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"s3:GetObject\",\"s3:GetObjectTagging\",\"s3:PutObjectTagging\",\"s3:PutObject\",\"s3:DeleteObject\"],\"Resource\":\"arn:aws:s3:::${BUCKET}/*\"},{\"Effect\":\"Allow\",\"Action\":[\"s3:ListBucket\"],\"Resource\":\"arn:aws:s3:::${BUCKET}\"}]}" >/dev/null
  echo "==> Role $ROLE_NAME created. Waiting for IAM propagation (10s)..."
  sleep 10
fi

# 2. Lambda function (container image). 3GB RAM and 300s for signatures + scanning.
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
  echo "==> Function $FUNCTION created."
  aws lambda wait function-active-v2 --profile "$PROFILE" --region "$REGION" --function-name "$FUNCTION"
fi

FUNCTION_ARN=$(aws lambda get-function --profile "$PROFILE" --region "$REGION" \
  --function-name "$FUNCTION" --query 'Configuration.FunctionArn' --output text)

# 3. Permission for S3 to invoke the Lambda (idempotent).
aws lambda add-permission --profile "$PROFILE" --region "$REGION" \
  --function-name "$FUNCTION" \
  --statement-id s3invoke \
  --action lambda:InvokeFunction \
  --principal s3.amazonaws.com \
  --source-arn "arn:aws:s3:::${BUCKET}" \
  --source-account "$ACCOUNT" >/dev/null 2>&1 || echo "    (s3invoke permission already existed)"

# 4. Bucket notification: any new object triggers the Lambda.
#    WARNING: this REPLACES the bucket notification configuration. If the bucket
#    already has other notifications, merge them manually.
aws s3api put-bucket-notification-configuration --profile "$PROFILE" --region "$REGION" \
  --bucket "$BUCKET" \
  --notification-configuration "{\"LambdaFunctionConfigurations\":[{\"LambdaFunctionArn\":\"${FUNCTION_ARN}\",\"Events\":[\"s3:ObjectCreated:*\"]}]}"

echo "==> Done. Lambda $FUNCTION scans every new object in s3://${BUCKET}."

# ──────────────────────────────────────────────────────────────────────────────
# 5. Provisioned Concurrency (OBS-14): mitigates the ClamAV cold start (loading
#    ~300 MB of signatures). An immutable version and a `torneo` alias are published;
#    provisioned concurrency is configured on the alias.
#
#    Cost: provisioned concurrency is billed while PROVISIONED_CONCURRENCY>0.
#    Therefore the default is 0 (no cost). During a tournament window, increase it:
#      PROVISIONED_CONCURRENCY=3 ./create_lambda.sh
#    or directly:
#      aws lambda put-provisioned-concurrency-config --function-name fas-av-scanner \
#        --qualifier torneo --provisioned-concurrent-executions 3
#    and when the tournament ends, set it back to 0 (or delete the config) to avoid
#    extra charges.
# ──────────────────────────────────────────────────────────────────────────────
ALIAS="${LAMBDA_ALIAS:-torneo}"
PROVISIONED_CONCURRENCY="${PROVISIONED_CONCURRENCY:-0}"

echo "==> Publishing version of $FUNCTION for provisioned concurrency..."
VERSION=$(aws lambda publish-version --profile "$PROFILE" --region "$REGION" \
  --function-name "$FUNCTION" --query 'Version' --output text)
echo "    published version: $VERSION"

if aws lambda get-alias --profile "$PROFILE" --region "$REGION" \
     --function-name "$FUNCTION" --name "$ALIAS" >/dev/null 2>&1; then
  aws lambda update-alias --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --name "$ALIAS" --function-version "$VERSION" >/dev/null
else
  aws lambda create-alias --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --name "$ALIAS" --function-version "$VERSION" >/dev/null
fi
echo "    alias '$ALIAS' -> version $VERSION"

if [ "$PROVISIONED_CONCURRENCY" -gt 0 ]; then
  aws lambda put-provisioned-concurrency-config --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --qualifier "$ALIAS" \
    --provisioned-concurrent-executions "$PROVISIONED_CONCURRENCY" >/dev/null
  echo "    provisioned concurrency = $PROVISIONED_CONCURRENCY on alias '$ALIAS'"
else
  # No cost: clear the config if it existed from a previous run.
  aws lambda delete-provisioned-concurrency-config --profile "$PROFILE" --region "$REGION" \
    --function-name "$FUNCTION" --qualifier "$ALIAS" >/dev/null 2>&1 || true
  echo "    provisioned concurrency = 0 (no cost; increase it during tournament windows)"
fi

echo "==> OBS-14 ready: immutable version + alias '$ALIAS' for provisioned concurrency."
