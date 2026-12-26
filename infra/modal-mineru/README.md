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
OCR_WORKER_CONCURRENCY=4   # matches max_inputs=4 on the T4 container
LLM_PROVIDER=bedrock
BEDROCK_MODEL_ID=eu.anthropic.claude-haiku-4-5-20251001-v1:0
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

## Production layout (OCR on T4, LLM on Bedrock Haiku)

The container runs two processes:

1. `MinerU2.5-Pro-1.2B` (`llama-server`, `:30002`) + `mineru-kit api-server`
   (`:8000`): OCR, exposed as `/v1/*` for `MINERU_URLS`.
2. All document classification and field extraction is done by **Bedrock
   Haiku 4.5 (text only, no Vision)** from the OCR markdown — see
   `.kiro/Progreso/Script Signal/ingest/preclassify_llm_text.py` for the
   preclassifier and `LLM_PROVIDER=bedrock` in the worker.

The `fas-mineru-models` volume holds only the two MinerU GGUFs (~1.24 GB).
Everything is behind `MODAL_API_TOKEN`; no LLM is loaded in Modal and
`/llm/v1/*` is no longer exposed.

## Cost

T4 at $0.000150/s base (~$0.54/h; with region="eu" the region multiplier is
1.15x → ~$0.62/h). Scales to 0. The container shuts down after 30 s without
requests (`scaledown_window=30`). If requests arrive in separate batches,
consider increasing it to 60–120 s to avoid more cold starts.

Volume storage: 1.24 GB × $0.09/GiB/month ≈ **$0.11/month**.
A ~210-document OCR batch costs ~$0.30–0.65 on the T4, plus ~$0.30–0.50 for
Bedrock Haiku text classification + extraction. See `COST_REPORT.md` for the
full breakdown.

## Concurrency tuning

The container is tuned for **4 concurrent OCR tasks** on one T4 (16 GB VRAM):
`cpu=4`, `@modal.concurrent(max_inputs=4)`, `llama-server -c 12288 -np 4`, and
`mineru-kit --concurrency 4 --vlm-max-concurrency 4`. On the worker set
`OCR_WORKER_CONCURRENCY=4`; for preclassification use `--workers 4` against
the Modal URL.

Measured with `bench_concurrency.py` (12 mixed samples, `tier=advanced`):

| Concurrent workers | Wall clock | docs/min | p50 / p95 | Est. T4 cost/doc |
|---:|---:|---:|---:|---:|
| 3 | 56.3 s | 12.8 | 13.4 / 16.4 s | $0.0008 |
| **4** | **47.2 s** | **15.3** | **14.1 / 20.0 s** | **$0.0007** |
| 5 | 45.3 s | 15.9 | 16.8 / 20.3 s | $0.0006 |
| 6 | 156.8 s | 4.6 | 74.7 / 134.1 s | $0.0022 |

Above 5 concurrent tasks throughput collapses (6-way contention on the T4), so
4 is the safe sweet spot with similar throughput to 5 and lower latency.

- `max_containers=1` is mandatory: MinerU task state lives in process memory,
  so a second container would 404 on polls for tasks created elsewhere. Scale
  up `max_inputs`/`cpu` inside the single container instead.
- To re-check the ceiling after any change, run
  `MODAL_API_TOKEN=<TOKEN> python3 infra/modal-mineru/bench_concurrency.py --base-url <URL> --workers <N>`.
  It measures wall clock, p50/p95 latency, throughput and GPU cost/document
  without touching the DB or S3.
- To return to local mode, simply restore `MINERU_URLS=http://localhost:8000:advanced`.
- The Nginx proxy is enabled with `OCR_PROXY_DOMAIN=ocr.fas-dev.site` and
  `OCR_UPSTREAM=https://fabiananillo--fas-mineru-web-app-eu.eu-west.modal.run`
  (both in the `fas/development` secret). If they are removed, no proxy is
  generated.
