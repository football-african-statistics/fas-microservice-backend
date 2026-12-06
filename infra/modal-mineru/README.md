# MinerU OCR en Modal (GPU T4, serverless)

Exponde la API v1 de MinerU que ya consume `MineruAdapter`, con un Bearer token.
El worker FAS **no necesita cambios de código**: solo apuntar `MINERU_URLS` al
endpoint de Modal y rellenar `MINERU_API_KEY`.

## 1. Preparar Modal

```bash
python3 -m pip install modal
modal setup            # login en el navegador
```

## 2. Subir los modelos a un Volume de Modal

Los modelos ya están en el contenedor Docker local `mineru-vlm` (volumen
`mineru-gguf`, 1,2 GB). Cópialos y súbelos una sola vez:

```bash
mkdir -p /tmp/opencode/mineru-models
docker cp mineru-vlm:/models/MinerU2.5-Pro-2605-1.2B-Q8_0.gguf /tmp/opencode/mineru-models/
docker cp mineru-vlm:/models/mmproj-MinerU2.5-Pro-2605-1.2B-Q8_0.gguf /tmp/opencode/mineru-models/

modal volume create fas-mineru-models
modal volume put fas-mineru-models /tmp/opencode/mineru-models/MinerU2.5-Pro-2605-1.2B-Q8_0.gguf /
modal volume put fas-mineru-models /tmp/opencode/mineru-models/mmproj-MinerU2.5-Pro-2605-1.2B-Q8_0.gguf /
```

## 3. Crear el token

```bash
TOKEN=$(openssl rand -hex 24)
modal secret create fas-mineru-token MODAL_API_TOKEN="$TOKEN"
echo "$TOKEN"   # guárdalo para el worker
```

## 4. Desplegar

```bash
modal deploy infra/modal-mineru/modal_app.py
```

La salida muestra la URL. La función se llama `web_app_eu` (cómputo en el EEE y
entradapordublín), por ejemplo:

```
https://dev--fas-mineru-web-app-eu.modal.run
```

Usa la URL exacta que muestre el despliegue.

> `region="eu"` no equivale a una región AWS concreta (p. ej. eu-west-3) y los
> logs/payloads grandes (>2 MiB) se almacenan en EE. UU. según la política de
> residencia de Modal.

## 5. Configurar el worker

En `apps/data-ingestion-service/.env`:

```env
MINERU_URLS=https://fabiananillo--fas-mineru-web-app-eu.modal.run:advanced
MINERU_API_KEY=<TOKEN>
OCR_TEXTRACT_ENABLED=false
OCR_WORKER_CONCURRENCY=6
```

Para producción se usa el dominio propio `ocr.fas-dev.site`, que el Nginx de
Elastic Beanstalk reenvía al endpoint de Modal. Así el hostname del workspace
(`fabiananillo--...modal.run`) no aparece en la configuración del worker.

```
MINERU_URLS=https://ocr.fas-dev.site:advanced
```

El sufijo `:advanced` lo entiende `mineruConnections()`; el adapter añade
automáticamente `Authorization: Bearer <MINERU_API_KEY>` a todas las llamadas.

## 6. Probar

```bash
curl -H "Authorization: Bearer $TOKEN" \
  https://ocr.fas-dev.site/v1/health
```

Debe responder JSON del api-server. Después prueba un documento real desde la
UI de ingesta y revisa que `mineru_task_id` empiece por `job_` y que el markdown
no esté vacío.

## Coste

T4 a $0,000150/s de base (~$0,54/h; con region="eu" el multiplicador de región
es 1,15x). Escala a 0. Los $30 de crédito iniciales cubren
varias horas de OCR. El contenedor se apaga solo tras 30 s sin peticiones (`scaledown_window=30`, mínimo permitido por Modal: 2 s). Si las peticiones llegan en tandas separadas, valorar subirlo a 60–120 s para evitar más cold starts.

## Notas

- `max_containers=1`: el estado de los tasks de MinerU vive en memoria del
  proceso; con un solo contenedor los polls siempre llegan al mismo sitio.
- Si necesitas más rendimiento, sube `max_inputs` (no el número de
  contenedores) o cambia a `gpu="l4"`.
- Para volver al modo local, basta con restaurar `MINERU_URLS=http://localhost:8000:advanced`.
- El proxy de Nginx se activa con `OCR_PROXY_DOMAIN=ocr.fas-dev.site` y
  `OCR_UPSTREAM=https://fabiananillo--fas-mineru-web-app-eu.eu-west.modal.run`
  (ambas en el secreto `fas/development`). Si se quitan, no se genera el proxy.
