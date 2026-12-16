#!/usr/bin/env bash
# El hook .ebextensions/03_associate_eip.config del repo tiene hardcoded la EIP
# de la cuenta ORIGEN (eipalloc-0d914f4154a2eabbd / 35.181.211.143).
# En la cuenta destino CFN crea EIPs nuevas: hay que reemplazar el allocation ID
# en el source bundle antes de subirlo a S3, si no el deploy de EB fallara.
#
# Uso:
#   bash fix-eip-hook.sh <ruta-al-repo-backend> <nuevo-allocation-id>
# Ejemplo:
#   bash fix-eip-hook.sh "/home/fabian/Documents/Football African Statistics/Repositories/Backend/fas-microservice-backend" eipalloc-NUEVO
set -euo pipefail
REPO="${1:?Ruta al repo backend}"
NEW="${2:?Nuevo allocation ID (output NewEip1/2/3 del stack)}"
HOOK="$REPO/.ebextensions/03_associate_eip.config"
OLD='eipalloc-0d914f4154a2eabbd'

[ -f "$HOOK" ] || { echo "No existe $HOOK" >&2; exit 1; }
grep -q "$OLD" "$HOOK" || { echo "El hook no contiene la EIP origen; ¿ya fue migrado?" >&2; exit 1; }

cp "$HOOK" "$HOOK.bak"
sed -i "s/$OLD/$NEW/g" "$HOOK"
echo "Actualizado $HOOK: $OLD -> $NEW"
echo "Backup en $HOOK.bak"
echo "Tras esto, reempaqueta el bundle (fas-gateway.zip) y súbelo a ApplicationSourceBucket."
