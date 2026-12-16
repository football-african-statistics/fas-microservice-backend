#!/usr/bin/env bash
# Deploys the template to the DESTINATION account.
# Usage: bash deploy.sh <destination-profile> [stack-name] [region] [template-bucket]
#
# template-bucket must be an S3 bucket in the destination account with
# server-side encryption allowed. It is only required when the template exceeds
# CloudFormation's 51,200-byte inline limit; deploy.sh then uploads the template
# to s3://<bucket>/cfn-validation/template.yaml before validating/deploying.
set -euo pipefail

BASE="$(cd "$(dirname "$0")" && pwd)"
if [ "$#" -lt 1 ]; then
  echo "Usage: bash deploy.sh <destination-profile> [stack] [region] [template-bucket]" >&2
  exit 2
fi
PROFILE="$1"
STACK="${2:-fas-dev-replica}"
REGION="${3:-eu-west-3}"
TEMPLATE_BUCKET="${4:-}"
SOURCE_ACCOUNT="456197019264"
TEMPLATE="$BASE/template.yaml"
TEMPLATE_BYTES=$(wc -c < "$TEMPLATE")

echo "== Verifying destination identity (profile: $PROFILE) =="
DEST=$(aws sts get-caller-identity --profile "$PROFILE" --output json | jq -r .Account)
echo "   Destination account: $DEST"

if [ "$DEST" = "$SOURCE_ACCOUNT" ]; then
  echo "ERROR: the profile points to the SOURCE account ($SOURCE_ACCOUNT). Use a destination-account profile." >&2
  exit 1
fi

echo "== Checking sensitive parameters =="
for p in DbMasterPassword ApplicationSecretString; do
  v=$(jq -r --arg k "$p" '.[] | select(.ParameterKey==$k) | .ParameterValue' "$BASE/params.json")
  if [[ "$v" == REPLACE_* || -z "$v" ]]; then
    echo "ERROR: edit params.json and fill in '$p' before deploying." >&2
    exit 1
  fi
done

echo "== Validating template =="
if [ "$TEMPLATE_BYTES" -gt 51200 ]; then
  if [ -z "$TEMPLATE_BUCKET" ]; then
    echo "ERROR: the template is $TEMPLATE_BYTES bytes (> 51200). Pass a destination S3 bucket as the 4th argument." >&2
    exit 1
  fi
  aws s3 cp "$TEMPLATE" "s3://$TEMPLATE_BUCKET/cfn-validation/template.yaml" \
    --region "$REGION" --profile "$PROFILE" --sse aws:kms >/dev/null
  aws cloudformation validate-template \
    --template-url "https://$TEMPLATE_BUCKET.s3.$REGION.amazonaws.com/cfn-validation/template.yaml" \
    --region "$REGION" --profile "$PROFILE" >/dev/null
else
  aws cloudformation validate-template \
    --template-body "file://$TEMPLATE" --region "$REGION" --profile "$PROFILE" >/dev/null
fi
echo "   Template OK"

echo "== Deploying stack $STACK in $REGION =="
DEPLOY_ARGS=(
  --profile "$PROFILE"
  --region "$REGION"
  --stack-name "$STACK"
  --template-file "$TEMPLATE"
  --parameter-overrides "$(jq -r '.[] | "\(.ParameterKey)=\(.ParameterValue)"' "$BASE/params.json" | tr '\n' ' ')"
  --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM
  --no-fail-on-empty-changeset
)
if [ -n "$TEMPLATE_BUCKET" ]; then
  DEPLOY_ARGS+=(--s3-bucket "$TEMPLATE_BUCKET" --s3-prefix cfn-deploy-artifacts)
fi
aws cloudformation deploy "${DEPLOY_ARGS[@]}"

echo "== Stack outputs =="
aws cloudformation describe-stacks --profile "$PROFILE" --region "$REGION" \
  --stack-name "$STACK" --query 'Stacks[0].Outputs' --output table
