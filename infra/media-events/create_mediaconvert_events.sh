#!/usr/bin/env bash
#
# OBS-12: entrega event-driven del estado de los jobs de AWS MediaConvert.
#
# Crea (idempotente):
#   - Cola SQS fas-mediaconvert-events (+ DLQ) que recibe los eventos.
#   - Regla EventBridge "MediaConvert Job State Change" (COMPLETE/ERROR/CANCELED)
#     en el bus por defecto, con la cola SQS como destino.
#   - La policy de la cola que autoriza a EventBridge a enviar mensajes.
#
# El worker del backend (data-ingestion) hace long-polling de la cola, resuelve
# el asset por transcodeJobId y marca READY/FAILED. El TranscodePollerService
# queda como reconciliación de respaldo (intervalo largo).
#
# Uso:  AWS_PROFILE=fas AWS_REGION=eu-west-3 ./create_mediaconvert_events.sh
set -euo pipefail

PROFILE="${AWS_PROFILE:-fas}"
REGION="${AWS_REGION:-eu-west-3}"
QUEUE="${MC_QUEUE:-fas-mediaconvert-events}"
DLQ="${MC_DLQ:-fas-mediaconvert-events-dlq}"
RULE="${MC_RULE:-fas-mediaconvert-job-state-change}"

ACCOUNT=$(aws sts get-caller-identity --profile "$PROFILE" --query Account --output text)

# 1. DLQ + cola principal (redrive tras 5 intentos fallidos).
DLQ_URL=$(aws sqs create-queue --profile "$PROFILE" --region "$REGION" \
  --queue-name "$DLQ" --query QueueUrl --output text)
DLQ_ARN=$(aws sqs get-queue-attributes --profile "$PROFILE" --region "$REGION" \
  --queue-url "$DLQ_URL" --attribute-names QueueArn --query 'Attributes.QueueArn' --output text)

REDRIVE="{\"deadLetterTargetArn\":\"${DLQ_ARN}\",\"maxReceiveCount\":\"5\"}"
QUEUE_URL=$(aws sqs create-queue --profile "$PROFILE" --region "$REGION" \
  --queue-name "$QUEUE" \
  --attributes "{\"MessageRetentionPeriod\":\"1209600\",\"RedrivePolicy\":\"$(echo "$REDRIVE" | sed 's/"/\\"/g')\"}" \
  --query QueueUrl --output text)
QUEUE_ARN=$(aws sqs get-queue-attributes --profile "$PROFILE" --region "$REGION" \
  --queue-url "$QUEUE_URL" --attribute-names QueueArn --query 'Attributes.QueueArn' --output text)

echo "==> SQS: $QUEUE_URL"
echo "    ARN: $QUEUE_ARN"

# 2. Regla EventBridge: MediaConvert Job State Change (solo estados finales).
RULE_ARN=$(aws events put-rule --profile "$PROFILE" --region "$REGION" \
  --name "$RULE" \
  --event-pattern '{"source":["aws.mediaconvert"],"detail-type":["MediaConvert Job State Change"],"detail":{"status":["COMPLETE","ERROR","CANCELED"]}}' \
  --query RuleArn --output text)
echo "==> EventBridge rule: $RULE_ARN"

# 3. Policy de la cola: permite a EventBridge (esa regla) enviar mensajes.
POLICY=$(cat <<JSON
{"Version":"2012-10-17","Statement":[{
  "Effect":"Allow",
  "Principal":{"Service":"events.amazonaws.com"},
  "Action":"sqs:SendMessage",
  "Resource":"${QUEUE_ARN}",
  "Condition":{"ArnEquals":{"aws:SourceArn":"${RULE_ARN}"}}
}]}
JSON
)
aws sqs set-queue-attributes --profile "$PROFILE" --region "$REGION" \
  --queue-url "$QUEUE_URL" \
  --attributes "{\"Policy\":\"$(echo "$POLICY" | sed 's/"/\\"/g' | tr -d '\n')\"}"

# 4. Target: la cola como destino de la regla.
aws events put-targets --profile "$PROFILE" --region "$REGION" \
  --rule "$RULE" \
  --targets "Id=sqs-mediaconvert,Arn=${QUEUE_ARN}" >/dev/null

echo "==> OBS-12 listo. Define en el backend:"
echo "    MEDIACONVERT_EVENTS_QUEUE_URL=${QUEUE_URL}"
