# CloudFront — URLs/cookies firmadas y gestión de claves

El contenido privado del bucket de media se sirve **sólo** a través de
CloudFront con **URLs/cookies firmadas**. La distribución exige firma mediante
un **trusted key group**; sin una firma válida CloudFront responde 403. El
backend (data-ingestion-service) firma con la clave privada (`CLOUDFRONT_PRIVATE_KEY`)
y el par `CLOUDFRONT_KEY_PAIR_ID`.

## Recursos actuales (cuenta de desarrollo)

| Recurso | Valor |
|---|---|
| Distribución | `E2337PYTXLLPM5` (`d28k7ccorihbdw.cloudfront.net`) |
| Public key | `fas-signing-key` → id **`KRWDDTK41C2EQ`** (= `CLOUDFRONT_KEY_PAIR_ID`) |
| Key group | `fas-key-group` → id `ea68451d-8b7d-4724-942e-40c1005e191f` |
| Origin | bucket privado de media vía OAC |

El `CLOUDFRONT_KEY_PAIR_ID` del secret/env debe coincidir con el id de la
public key que está **dentro del key group** que la distribución tiene como
`TrustedKeyGroups`. La clave privada correspondiente vive en Secrets Manager
(`fas/development` → `CLOUDFRONT_PRIVATE_KEY`, PEM con `\n` escapados). **Nunca**
se commitea la clave privada.

## Cómo se creó (referencia)

```bash
# 1. Par de claves RSA 2048 (la privada no sale de aquí / Secrets Manager)
openssl genrsa -out private_key.pem 2048
openssl rsa -pubout -in private_key.pem -out public_key.pem

# 2. Subir la PÚBLICA a CloudFront
aws cloudfront create-public-key --profile fasdev \
  --public-key-config CallerReference=fas-signing-key-1,Name=fas-signing-key,EncodedKey="$(cat public_key.pem)"

# 3. Crear el key group con esa public key
aws cloudfront create-key-group --profile fasdev \
  --key-group-config 'Name=fas-key-group,Items=["<PUBLIC_KEY_ID>"]'

# 4. La distribución referencia el key group en TrustedKeyGroups del cache behavior.
```

## Rotación de claves (sin downtime)

CloudFront permite varias public keys en un key group a la vez, lo que habilita
una rotación solapada **sin interrumpir** las firmas en vuelo:

1. **Generar** un nuevo par RSA (como arriba) y subir la nueva public key:
   `aws cloudfront create-public-key ... Name=fas-signing-key-<fecha>`.
2. **Añadir** la nueva public key al key group `fas-key-group` **junto a la
   actual** (el key group queda con 2 keys). Esto se hace con
   `update-key-group` pasando el `IfMatch` (ETag) actual y la lista con ambos ids.
   Mientras ambas estén en el grupo, CloudFront acepta firmas de cualquiera de
   las dos.
3. **Desplegar** el backend con la nueva clave privada + nuevo
   `CLOUDFRONT_KEY_PAIR_ID` (actualizar en Secrets Manager `fas/development`).
   A partir de aquí las firmas nuevas usan la clave nueva.
4. **Esperar** a que caduquen las URLs/cookies firmadas con la clave vieja
   (según el TTL de firma que use el backend; típicamente minutos/horas).
5. **Retirar** la public key vieja del key group (`update-key-group` dejando sólo
   la nueva) y **borrar** la public key vieja (`delete-public-key`).

Política recomendada: **rotación anual** o inmediata ante sospecha de
compromiso de la clave privada. Como la privada vive en Secrets Manager, una
rotación de emergencia = generar par nuevo + pasos 1–5.

### Comandos de rotación

```bash
# Subir nueva public key
aws cloudfront create-public-key --profile fasdev \
  --public-key-config CallerReference=fas-signing-key-$(date +%Y%m%d),Name=fas-signing-key-$(date +%Y%m%d),EncodedKey="$(cat public_key_new.pem)"

# Añadir ambas al key group (necesita el ETag actual via get-key-group)
aws cloudfront get-key-group --id ea68451d-8b7d-4724-942e-40c1005e191f --profile fasdev   # -> ETag
aws cloudfront update-key-group --profile fasdev \
  --id ea68451d-8b7d-4724-942e-40c1005e191f --if-match <ETag> \
  --key-group-config 'Name=fas-key-group,Items=["<NEW_PUBLIC_KEY_ID>","KRWDDTK41C2EQ"]'

# ... desplegar backend con la nueva privada + KEY_PAIR_ID ...
# ... esperar expiración de firmas viejas ...

# Retirar la vieja del grupo y borrarla
aws cloudfront update-key-group --profile fasdev \
  --id ea68451d-8b7d-4724-942e-40c1005e191f --if-match <ETag2> \
  --key-group-config 'Name=fas-key-group,Items=["<NEW_PUBLIC_KEY_ID>"]'
aws cloudfront delete-public-key --id KRWDDTK41C2EQ --if-match <ETag3> --profile fasdev
```

> Importante: `update-key-group` y `delete-public-key` requieren el `IfMatch`
> (ETag) devuelto por el `get-*` inmediatamente anterior. Nunca quites la clave
> vieja del grupo antes de que hayan caducado todas las firmas emitidas con ella,
> o romperás la reproducción/descarga en curso.
