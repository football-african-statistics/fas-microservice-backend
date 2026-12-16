#!/usr/bin/env bash
# Despliega la plantilla en la cuenta DESTINO.
# Uso: bash deploy.sh <profile-destino> [nombre-stack] [region]
set -euo pipefail

BASE="$(cd "$(dirname "$0")" && pwd)"
PROFILE="${1:?Uso: bash deploy.sh <profile-destino> [stack] [region]}"
STACK="${2:-fas-dev-replica}"
REGION="${3:-eu-west-3}"
SOURCE_ACCOUNT="456197019264"

echo "== Verificando identidad destino (profile: $PROFILE) =="
DEST=$(aws sts get-caller-identity --profile "$PROFILE" --output json | jq -r .Account)
echo "   Cuenta destino: $DEST"

if [ "$DEST" = "$SOURCE_ACCOUNT" ]; then
  echo "ERROR: el profile apunta a la cuenta ORIGEN ($SOURCE_ACCOUNT). Usa un profile de la cuenta destino." >&2
  exit 1
fi

echo "== Validando plantilla =="
aws cloudformation validate-template \
  --template-body "file://$BASE/template.yaml" --region "$REGION" --profile "$PROFILE" >/dev/null
echo "   Plantilla OK"

echo "== Comprobando parametros sensibles =="
for p in DbMasterPassword ApplicationSecretString; do
  v=$(jq -r --arg k "$p" '.[] | select(.ParameterKey==$k) | .ParameterValue' "$BASE/params.json")
  if [[ "$v" == REEMPLAZAR* || -z "$v" ]]; then
    echo "ERROR: edita params.json y rellena '$p' antes de desplegar." >&2
    exit 1
  fi
done

echo "== Desplegando stack $STACK en $REGION =="
aws cloudformation deploy \
  --profile "$PROFILE" \
  --region "$REGION" \
  --stack-name "$STACK" \
  --template-file "$BASE/template.yaml" \
  --parameter-overrides "$(jq -r '.[] | "\(.ParameterKey)=\(.ParameterValue)"' "$BASE/params.json" | tr '\n' ' ')" \
  --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM \
  --no-fail-on-empty-changeset

echo "== Outputs del stack =="
aws cloudformation describe-stacks --profile "$PROFILE" --region "$REGION" \
  --stack-name "$STACK" --query 'Stacks[0].Outputs' --output table
