# Entrega segura de video (HLS + CloudFront) — Setup de infraestructura

Este documento describe la infraestructura AWS necesaria para que funcione la
reproducción protegida de video del dominio **MediaAsset** (data-ingestion-service).

El **código backend ya está implementado**. Lo que sigue es infraestructura de la
cuenta AWS (consola o IaC) que **no se crea desde el repo** y que hay que
provisionar una vez. Mientras no exista, el servicio arranca igualmente: la
transcodificación queda deshabilitada (log `MediaConvert not configured`) y
`mediaAssetPlaybackTicket` responde un error controlado.

---

## Arquitectura

```
Admin sube MP4  ──►  S3 privado (bucket fas-platform-media)
                         │
                   mediaAssetStartTranscode
                         │
                   AWS MediaConvert  ──►  HLS (.m3u8 + segmentos .ts)  ──►  S3 privado (media/<owner>/<id>/hls/)
                         │
Viewer autorizado ──► mediaAssetPlaybackTicket ──► CloudFront Signed Cookies + manifestUrl
                         │
                   CloudFront (OAC, S3 bloqueado)  ──►  reproductor HLS (hls.js / Safari)
```

Claves de seguridad:
- El bucket S3 es **privado**; solo CloudFront puede leerlo (Origin Access Control).
- El MP4 original **nunca** se expone para reproducción; solo el HLS transcodificado.
- El acceso al HLS requiere **cookies firmadas de CloudFront** de corta duración,
  emitidas por el backend **solo** tras validar el rol del usuario.

> Nota realista: esto bloquea la descarga directa y el acceso no autorizado. NO
> impide la grabación de pantalla ni la cámara apuntando a la pantalla (limitación
> física, ninguna solución lo evita). Para bloquear captura por software se
> necesitaría DRM (fase futura; MediaConvert/MediaPackage + proveedor SPEKE).

---

## 1. CloudFront: key pair para firmar (Signed Cookies/URLs)

1. Genera un par de claves RSA 2048:
   ```
   openssl genrsa -out cloudfront_private_key.pem 2048
   openssl rsa -pubout -in cloudfront_private_key.pem -out cloudfront_public_key.pem
   ```
2. En CloudFront → **Public keys**: sube `cloudfront_public_key.pem`. Anota el
   **Public key ID** (empieza por `K...`).
3. En CloudFront → **Key groups**: crea un key group que contenga esa public key.
4. Guarda la **private key** en Secrets Manager (o en las CodeBuild/EB env vars).
   El backend la lee de `CLOUDFRONT_PRIVATE_KEY`.

El `Public key ID` del paso 2 es el valor de `CLOUDFRONT_KEY_PAIR_ID`.

## 2. CloudFront: distribución con OAC + restrict viewer access

1. Origen = el bucket S3 `fas-platform-media` con **Origin Access Control (OAC)**.
2. En la policy del bucket, permite `s3:GetObject` **solo** al OAC de esa
   distribución (y quita cualquier acceso público).
3. En el **Behavior** que sirve el prefijo de video (p.ej. `/media/*`):
   - **Restrict viewer access = Yes**, Trusted key groups = el key group del paso 1.
   - Esto obliga a que toda petición traiga cookies/URL firmadas válidas.
4. `CDN_URL` = el dominio de la distribución (p.ej. `https://dxxxx.cloudfront.net`
   o el CNAME propio). Ya existe en el `.env` de ingestion.
5. (Opcional) `CLOUDFRONT_DISTRIBUTION_ID` para invalidaciones de caché.

## 3. AWS Elemental MediaConvert

1. Crea un **rol IAM** para MediaConvert con permisos de lectura/escritura sobre
   el bucket `fas-platform-media` (get del MP4 de entrada, put del HLS de salida).
   Anota su ARN → `MEDIACONVERT_ROLE_ARN`.
2. Obtén el **endpoint de la cuenta** para MediaConvert (es específico por cuenta/región):
   ```
   aws mediaconvert describe-endpoints --region eu-west-3
   ```
   El valor `Url` → `MEDIACONVERT_ENDPOINT`.
3. (Opcional) Si usas una cola on-demand/reserved específica, su ARN →
   `MEDIACONVERT_QUEUE_ARN`. Si se omite, usa la cola Default.
4. Asegura que las credenciales del servicio (`AWS_S3_ACCESS_KEY_ID` /
   `AWS_S3_SECRET_ACCESS_KEY`, ya presentes) puedan llamar a `mediaconvert:CreateJob`
   y `mediaconvert:GetJob`, y `iam:PassRole` sobre el rol del paso 1.

## 4. (Recomendado) Notificación de fin de job

El backend marca `READY` de dos formas:
- **Polling**: llamar `mediaAssetSyncTranscode(id)` hasta que el estado sea READY/FAILED.
- **Event-driven (mejor)**: configurar un **EventBridge rule** sobre
  `MediaConvert Job State Change` (COMPLETE/ERROR) que invoque un webhook/Lambda
  que resuelva el `mediaAssetId` (por el jobId) y dispare `SyncTranscodeStatusCommand`.
  (El webhook/Lambda queda como trabajo de integración; el comando ya existe.)

---

## Variables de entorno (resumen)

| Variable | Requerida | Para qué |
|---|---|---|
| `S3_BUCKET` | sí (ya existe) | bucket de media (privado) |
| `AWS_REGION` | sí (ya existe) | región AWS |
| `AWS_S3_ACCESS_KEY_ID` / `AWS_S3_SECRET_ACCESS_KEY` | sí (ya existe) | credenciales S3 + MediaConvert |
| `CDN_URL` | sí (ya existe) | dominio CloudFront para componer URLs firmadas |
| `CLOUDFRONT_DISTRIBUTION_ID` | opcional (ya existe) | invalidaciones de caché |
| `CLOUDFRONT_KEY_PAIR_ID` | **nueva** | Public key ID de CloudFront (firma) |
| `CLOUDFRONT_PRIVATE_KEY` | **nueva** | private key PEM (firma). Admite `\n` escapados |
| `MEDIACONVERT_ENDPOINT` | **nueva** | endpoint de MediaConvert de la cuenta |
| `MEDIACONVERT_ROLE_ARN` | **nueva** | rol IAM que MediaConvert asume |
| `MEDIACONVERT_QUEUE_ARN` | **nueva, opcional** | cola específica (si no, Default) |
| `PLAYBACK_ALLOWED_ROLES` | **nueva, opcional** | CSV de roles con acceso a reproducir. Default: `SUPER_ADMIN,CLUB_ADMIN,MEDIA,PREMIUM,BETTING,AGENT,SCOUT,ACADEMY` |

Sin `CLOUDFRONT_KEY_PAIR_ID`/`CLOUDFRONT_PRIVATE_KEY` → `mediaAssetPlaybackTicket`
devuelve "entrega protegida no configurada".
Sin `MEDIACONVERT_ENDPOINT`/`MEDIACONVERT_ROLE_ARN` → la transcodificación queda
deshabilitada (no-op, el servicio arranca igual).

---

## Operaciones GraphQL del dominio

Subida genérica de assets (imágenes/videos a cualquier entidad):
- `mediaAssetRequestUpload(input)` → `{ uploadUrl, key, expiresIn }` (presigned PUT a S3)
- `mediaAssetCreate(input)` → persiste el asset (deriva `kind` del contentType)
- `mediaAssets(ownerType, ownerId, status, page, limit)` / `mediaAsset(id)` → consulta
- `mediaAssetDelete(id)`

Video HLS protegido:
- `mediaAssetStartTranscode(id)` → dispara MediaConvert MP4→HLS (admin)
- `mediaAssetSyncTranscode(id)` → sincroniza estado del job (admin / webhook)
- `mediaAssetPlaybackTicket(id)` → **requiere login + rol autorizado**; devuelve
  `{ manifestUrl, cookies[], expiresIn }`. El front setea las cookies en el dominio
  del CDN y carga `manifestUrl` en un reproductor HLS.

## Flujo del reproductor (frontend, fuera de este repo)

1. Llamar `mediaAssetPlaybackTicket(id)`.
2. Setear cada cookie `{name,value}` para el dominio de CloudFront (requiere que el
   front y el CDN compartan dominio/subdominio, o usar `document.cookie` con el
   dominio del CDN y `Secure`).
3. Cargar `manifestUrl` con **hls.js** (Chrome/Firefox) o `<video>` nativo (Safari),
   con `xhrSetup`/`withCredentials` para que las cookies viajen a CloudFront.
