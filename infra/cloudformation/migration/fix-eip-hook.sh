#!/usr/bin/env bash
# The repository's .ebextensions/03_associate_eip.config hook has the SOURCE
# account EIP hardcoded (eipalloc-0d914f4154a2eabbd / 35.181.211.143).
# In the destination account CFN creates new EIPs: the allocation ID must be
# replaced in the source bundle before uploading it to S3, otherwise the EB
# deployment will fail.
#
# Usage:
#   bash fix-eip-hook.sh <path-to-backend-repo> <new-allocation-id>
# Example:
#   bash fix-eip-hook.sh "/home/fabian/Documents/Football African Statistics/Repositories/Backend/fas-microservice-backend" eipalloc-NEW
set -euo pipefail
REPO="${1:?Path to the backend repo}"
NEW="${2:?New allocation ID (NewEip1/2/3 output from the stack)}"
HOOK="$REPO/.ebextensions/03_associate_eip.config"
OLD='eipalloc-0d914f4154a2eabbd'

[ -f "$HOOK" ] || { echo "$HOOK does not exist" >&2; exit 1; }
grep -q "$OLD" "$HOOK" || { echo "The hook does not contain the source EIP; was it already migrated?" >&2; exit 1; }

cp "$HOOK" "$HOOK.bak"
sed -i "s/$OLD/$NEW/g" "$HOOK"
echo "Updated $HOOK: $OLD -> $NEW"
echo "Backup at $HOOK.bak"
echo "After this, repackage the bundle (fas-gateway.zip) and upload it to ApplicationSourceBucket."
