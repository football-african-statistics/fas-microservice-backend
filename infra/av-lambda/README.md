# Antivirus (ClamAV) — Lambda disparada por S3

Escaneo antivirus **global y automático** de cualquier archivo subido al bucket
`fas-platform-media`. No está atado al dominio de media: cubre media assets,
fotos de perfil, logos, CVs… cualquier objeto que entre al bucket.

## Cómo funciona

```
Subida (presigned PUT) → S3 → evento s3:ObjectCreated → Lambda (ClamAV)
                                                           │
                                     ┌─────────────────────┴─────────────────────┐
                                     │ limpio    → tag  av-status=CLEAN           │
                                     │ infectado → mueve a quarantine/… + borra   │
                                     │             original, tag av-status=INFECTED│
                                     │ error     → tag av-status=ERROR            │
                                     └────────────────────────────────────────────┘
```

ClamAV corre **dentro de la Lambda** (empaquetado en la imagen de contenedor en
ECR). No consume RAM de la instancia de la aplicación ni corre en local.

El backend lee la tag `av-status` del objeto para decidir si publica /
transcodifica / modera. Un asset solo debería avanzar cuando `av-status=CLEAN`.

## Archivos

| Archivo | Qué hace |
|---|---|
| `handler.py` | Handler de la Lambda: descarga, escanea, etiqueta, pone en cuarentena. |
| `Dockerfile` | Imagen: base Lambda Python 3.12 + ClamAV + firmas horneadas + handler. |
| `requirements.txt` | Deps Python (boto3). |
| `deploy.sh` | Build + push a ECR + update de la función. **También refresca firmas.** |
| `create_lambda.sh` | Crea (una vez) rol IAM, función, permiso S3 y la notificación del bucket. |

## Despliegue inicial

```bash
cd infra/av-lambda
AWS_PROFILE=fas AWS_REGION=eu-west-3 ./deploy.sh         # construye y sube la imagen
AWS_PROFILE=fas AWS_REGION=eu-west-3 ./create_lambda.sh  # crea función + trigger S3
```

## Actualizar firmas de virus

Las firmas NO se descargan de la CDN de ClamAV en build-time (esa CDN devuelve
403 "Blocked by CDN" en muchos entornos). En su lugar, el Dockerfile toma las
firmas **ya horneadas** de la imagen oficial `clamav/clamav:stable` (multi-stage
`COPY --from=sigs`). Esa imagen se publica con firmas recientes.

Para mantenerlas al día, re-ejecuta `deploy.sh` periódicamente (semanal
recomendado, vía cron/CI). Como el build hace `pull` de `clamav/clamav:stable`,
cada rebuild recoge las firmas más recientes de la imagen oficial y actualiza la
función — sin tocar la CDN de ClamAV ni la infra.

## Variables de entorno de la Lambda

| Var | Default | Descripción |
|---|---|---|
| `QUARANTINE_PREFIX` | `quarantine/` | Prefijo S3 donde se aíslan los infectados. |
| `SKIP_PREFIXES` | `quarantine/,textract-input/` | Prefijos a ignorar (coma). `textract-input/` se excluye siempre porque son objetos temporales que pueden borrarse antes del etiquetado. Útil también para `media/*/hls/`. |
| `MAX_BYTES` | `0` | Si >0, escanea solo los primeros N bytes (escaneo parcial de archivos grandes como video). |
| `CLAMAV_DB_PATH` | `/var/lib/clamav` | Ruta de la base de firmas dentro de la imagen. |

## Notas de costo y operación

- Pago por invocación/duración (~$0–3/mes a volumen bajo-medio). No hay coste
  fijo de RAM permanente.
- Arranque en frío de varios segundos por cargar las firmas (~1 GB); aceptable
  para un escaneo asíncrono.
- La notificación del bucket se **reemplaza** en `create_lambda.sh`; si el
  bucket ya tenía otras notificaciones, fusiónalas a mano.
- `MAX_BYTES` conviene si subes vídeos grandes y quieres acotar tiempo/memoria
  de la Lambda (escaneo de cabecera).

## Ciclo de vida de los objetos en cuarentena (S3)

Cuando ClamAV detecta una amenaza, el handler **copia** el objeto a
`quarantine/<key-original>`, etiqueta la copia con `av-status=INFECTED` (y la
firma detectada) y **borra el original**. La Lambda ignora el prefijo
`quarantine/` (`SKIP_PREFIXES`), así que no re-escanea lo ya aislado. Esos
objetos infectados NO deben acumularse indefinidamente en el bucket. Se
gobiernan con una **S3 Lifecycle rule** en el bucket de media
(`fas-platform-media-<account-id>`):

| Regla | Prefijo | Acción |
|---|---|---|
| `expire-quarantined-infected` | `quarantine/` | Expira (borra) los objetos a los **30 días**. Incluye `NoncurrentVersionExpiration` de **7 días** como salvaguarda: el bucket hoy **no tiene versionado**, así que sólo aplicaría si se activa. |
| `abort-incomplete-multipart-uploads` | (todo el bucket) | Aborta subidas multipart incompletas a los **7 días** (higiene/coste). |

Los 30 días dan margen para análisis forense o auditoría del incidente antes de
purgar el archivo malicioso. Ajusta el plazo según tu política de retención.

Aplicar / revisar la regla (idempotente):

```bash
# Ver la configuración actual
aws s3api get-bucket-lifecycle-configuration \
  --bucket fas-platform-media-<account-id> --profile fasdev --region eu-west-3

# Aplicar (reemplaza TODA la configuración de lifecycle del bucket)
aws s3api put-bucket-lifecycle-configuration \
  --bucket fas-platform-media-<account-id> --profile fasdev --region eu-west-3 \
  --lifecycle-configuration file://lifecycle.json
```

`lifecycle.json`:

```json
{
  "Rules": [
    {
      "ID": "expire-quarantined-infected",
      "Filter": { "Prefix": "quarantine/" },
      "Status": "Enabled",
      "Expiration": { "Days": 30 },
      "NoncurrentVersionExpiration": { "NoncurrentDays": 7 }
    },
    {
      "ID": "abort-incomplete-multipart-uploads",
      "Filter": { "Prefix": "" },
      "Status": "Enabled",
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    }
  ]
}
```

> Nota: `put-bucket-lifecycle-configuration` **reemplaza** toda la configuración
> de lifecycle del bucket. Si añades reglas nuevas, incluye también las
> existentes en el mismo documento.
