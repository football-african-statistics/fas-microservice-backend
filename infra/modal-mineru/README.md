# MinerU OCR on Modal (serverless T4 GPU)

Exposes the MinerU v1 API already consumed by `MineruAdapter`, with a Bearer token.
The FAS worker **requires no code changes**: only point `MINERU_URLS` to the Modal
endpoint and fill in `MINERU_API_KEY`.

## 1. Set up Modal

```bash
python3 -m pip install modal
modal setup            # browser login
```

## 2. Upload the models to a Modal Volume

The models are already in the local `mineru-vlm` Docker container (`mineru-gguf`
volume, 1.2 GB). Copy and upload them once:

```bash
mkdir -p /tmp/opencode/mineru-models
docker cp mineru-vlm:/models/MinerU2.5-Pro-2605-1.2B-Q8_0.gguf /tmp/opencode/mineru-models/
docker cp mineru-vlm:/models/mmproj-MinerU2.5-Pro-2605-1.2B-Q8_0.gguf /tmp/opencode/mineru-models/

modal volume create fas-mineru-models
modal volume put fas-mineru-models /tmp/opencode/mineru-models/MinerU2.5-Pro-2605-1.2B-Q8_0.gguf /
modal volume put fas-mineru-models /tmp/opencode/mineru-models/mmproj-MinerU2.5-Pro-2605-1.2B-Q8_0.gguf /
```

## 3. Create the token

```bash
TOKEN=$(openssl rand -hex 24)
modal secret create fas-mineru-token MODAL_API_TOKEN="$TOKEN"
echo "$TOKEN"   # save it for the worker
```

## 4. Deploy

```bash
modal deploy infra/modal-mineru/modal_app.py
```

The output shows the URL. The function is called `web_app_eu` (compute in the EEA
and input through Dublin), for example:

```
https://dev--fas-mineru-web-app-eu.modal.run
```

Use the exact URL shown by the deployment.

> `region="eu"` is not equivalent to a specific AWS region (for example,
> eu-west-3), and logs/large payloads (>2 MiB) are stored in the US according to
> Modal's residency policy.

## 5. Configure the worker

In `apps/data-ingestion-service/.env`:

```env
MINERU_URLS=https://fabiananillo--fas-mineru-web-app-eu.modal.run:advanced
MINERU_API_KEY=<TOKEN>
OCR_TEXTRACT_ENABLED=false
OCR_WORKER_CONCURRENCY=6
```

For production, use the custom domain `ocr.fas-dev.site`, which Elastic Beanstalk
Nginx forwards to the Modal endpoint. That way the workspace hostname
(`fabiananillo--...modal.run`) does not appear in the worker configuration.

```
MINERU_URLS=https://ocr.fas-dev.site:advanced
```

The `:advanced` suffix is understood by `mineruConnections()`; the adapter
automatically adds `Authorization: Bearer <MINERU_API_KEY>` to all calls.

## 6. Test

```bash
curl -H "Authorization: Bearer $TOKEN" \
  https://ocr.fas-dev.site/v1/health
```

It should return JSON from the api-server. Then test a real document from the
ingestion UI and check that `mineru_task_id` starts with `job_` and that the
markdown is not empty.

## Cost

T4 at $0.000150/s base (~$0.54/h; with region="eu" the region multiplier is
1.15x). Scales to 0. The initial $30 credit covers several hours of OCR. The
container shuts down after 30 s without requests (`scaledown_window=30`, Modal's
minimum allowed: 2 s). If requests arrive in separate batches, consider
increasing it to 60–120 s to avoid more cold starts.

## Notes

- `max_containers=1`: MinerU task state lives in process memory; with a single
  container, polls always reach the same place.
- If you need more throughput, increase `max_inputs` (not the number of
  containers) or change to `gpu="l4"`.
- To return to local mode, simply restore `MINERU_URLS=http://localhost:8000:advanced`.
- The Nginx proxy is enabled with `OCR_PROXY_DOMAIN=ocr.fas-dev.site` and
  `OCR_UPSTREAM=https://fabiananillo--fas-mineru-web-app-eu.eu-west.modal.run`
  (both in the `fas/development` secret). If they are removed, no proxy is
  generated.
