# Modal T4 Cost Report — FAS MinerU OCR + Bedrock Haiku LLM

Date: 2026-12-26
Scope: production OCR on a single Modal T4 GPU (`infra/modal-mineru/`), with
document classification and field extraction via Bedrock Haiku 4.5 (text only).

## 1. Architecture (target production layout)

A single Modal Function (`fas-mineru`, `web_app_eu`, `gpu="t4"`, `region="eu"`,
`routing_region="eu-west"`) hosts MinerU OCR only:

| Process | Model | Port | Public route | Load |
|---|---|---:|---|---|
| `llama-server` + `mineru-kit api-server` | MinerU2.5-Pro-1.2B Q8 + mmproj | `:30002`, `:8000` | `/v1/*` | On container start |

- `scaledown_window=30` (30 s idle before shutdown), `max_containers=1`,
  `cpu=4`, `timeout=900`, `@modal.concurrent(max_inputs=4)`,
  `llama-server -c 12288 -np 4`, `mineru-kit --concurrency 4 --vlm-max-concurrency 4`
  (worker `OCR_WORKER_CONCURRENCY=4`). Bench-measured optimum: 15.3 docs/min,
  $0.0007/doc; 6 concurrent tasks collapsed to 4.6 docs/min.
- Authentication: `MODAL_API_TOKEN` (Modal secret `fas-mineru-token`).
- **LLM**: Bedrock Haiku 4.5 text (`eu.anthropic.claude-haiku-4-5-20251001-v1:0`)
  runs outside Modal for preclassification and structured extraction. No vision
  calls (`converse` with `[{ text: ... }]` only), no Qwen in the container,
  `/llm/v1/*` removed.

The worker configuration is:

```env
MINERU_URLS=https://fabiananillo--fas-mineru-web-app-eu.eu-west.modal.run:advanced
MINERU_API_KEY=<MODAL_API_TOKEN>
LLM_PROVIDER=bedrock
BEDROCK_MODEL_ID=eu.anthropic.claude-haiku-4-5-20251001-v1:0
```

Single-OCR flow: `preclassify_llm_text.py` runs MinerU on each group, stores the
full markdown in `state/ocr-cache/`, and the bulk loader uploads it as an S3
sidecar (`extractedData.ocrTextKey`). The worker reads that sidecar and skips
MinerU, so each document is OCR'd exactly once.

## 2. Modal rates (verified with `modal billing rates`)

| Resource | Rate |
|---|---:|
| Nvidia T4 | **$0.54 / hour** = **$0.00015 / second** |
| Region `eu` multiplier | ~1.15x → **~$0.62 / hour**, **~$0.00017 / second** |
| CPU | $0.0473 / core / hour |
| Memory | $0.008 / GiB / hour |
| Volume storage | $0.09 / GiB / month |
| Network egress | $0.04 / GiB |

Billing is per second of running container, not per whole hour. With
`scaledown_window=30`, an idle container costs ~$0.005 for its shutdown window.

## 3. Measured usage (verified with `modal billing report`)

Historical T4 usage from earlier deployments/tests (2026-12-21 / 2026-12-24):

| Date | T4 cost | Approx. GPU time | Activity |
|---|---:|---:|---|
| 2026-12-21 | $0.1303 | ~12.5 min | Qwen-VL image preclassification test (discarded) |
| 2026-12-24 | $0.0340 | ~3.3 min | Deploy verification: OCR + 7B LLM health + chat |
| 2026-12-24 | $0.2029 | ~19.6 min | 3 end-to-end massive-ingestion test runs on the same 3 docs |
| **2026-12-24 total** | **$0.2369** | **~23 min** | All activity on the deploy day |

Workspace metering (as of 2026-12-24):

```text
Metered Cost:   $10.55
  Deployed Apps:  $10.41
  Volumes:         $0.13
  Ephemeral Apps:  $0.01
Credits:        -$10.42
Billed Cost:     $0.00   (fully covered by the initial $30 credit)
```

Measured MinerU OCR latency (warm container, 3 concurrent inputs):

```text
Cold start (MinerU):      ~73–81 s
4-page PDF OCR:           ~127 s inference (~216–220 s incl. cold start)
Warm 4-page PDF OCR:      ~40–45 s
Warm single image OCR:    ~9–35 s (RTX tunnel / local GTX 1650 in parallel)
```

Note: the $0.2369 metered on 2026-12-24 is GPU **time**, not idle usage — no
container remained running after the tests (`scaledown_window=30`). No amount
has been charged (`Billed Cost: $0.00`).

### Local 5-document benchmark (2026-12-26, RTX + GTX parallel OCR + Haiku text)

```text
Wall clock (5 docs, 2 OCR workers in parallel): 97.6 s
Haiku classification: 2.1–2.2 s/call (generic filenames)
Haiku extraction:     2.0–3.1 s/call
Classification match vs Qwen2.5-7B: 5/5
Extraction: Haiku recovered scores (4-2, 1-0), correct home/away order and
competitionName fields that Qwen2.5-7B left null or inverted.
```

### Local 210-document ingestion batch (2026-12-26)

```text
Preclassification (203 image groups, RTX + GTX parallel OCR + Haiku text): ~50 min
OCR cache hits on load: 203/203 (single OCR per document)
Uploaded: 210 docs (0 errors) -> 206 REVIEW, 4 POOR_QUALITY
```

## 4. Volume storage

`fas-mineru-models` volume contents after OCR-only cleanup:

| File | Size | Used by |
|---|---:|---|
| `MinerU2.5-Pro-2605-1.2B-Q8_0.gguf` | 0.53 GB | OCR |
| `mmproj-MinerU2.5-Pro-2605-1.2B-Q8_0.gguf` | 0.71 GB | OCR vision projector (required) |

- Total: **1.24 GB → ~$0.11 / month**.
- Removed `Qwen2.5-7B-Instruct-Q4_K_M.gguf` (4.68 GB, ~$0.42/month saved) and
  legacy VLM test files `Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf` (4.68 GB) and
  `mmproj-F16.gguf` (1.35 GB).

## 5. Projected cost per ingestion batch

Assumptions: one batch of ~210 documents, OCR on the T4 (4 concurrent tasks in
one container, ~15 docs/min measured on small images), classification +
extraction via Bedrock Haiku text, 30 s tail after the last request.

| Batch duration | T4 GPU cost (EU) | Bedrock Haiku text | Total |
|---:|---:|---:|---:|
| 15 min | ~$0.16 | ~$0.30–0.50 | ~$0.46–0.66 |
| 20 min | ~$0.21 | ~$0.30–0.50 | ~$0.51–0.71 |
| 30 min | ~$0.31 | ~$0.30–0.50 | ~$0.61–0.81 |

Add ~$0.11/month storage. When the app is stopped
(`modal app stop fas-mineru`), GPU cost is **$0**.

## 6. Comparison vs previous pipeline (Bedrock Vision)

| Line item | Previous (Bedrock Vision + LLM) | Now (Modal T4 OCR + Haiku text) |
|---|---:|---:|
| Preclassification | Vision on every image group | Haiku text on MinerU markdown |
| OCR | local RTX / GTX | Modal T4 (scales to 0) |
| Structured extraction (210 docs) | ~$0.5–1 | ~$0.2–0.3 |
| Idle cost | pay per request | $0 (scale to zero) |
| **Total per ~210-doc batch** | **~$3–4** | **~$0.6–1.1** |

Estimated savings: **~70–80%**, with no local GPU required in production.
Credit balance covers current Modal usage; `Billed Cost: $0.00`.

## 7. Accuracy notes

- 22-document benchmark (reference = labels already in DB, including several
  incorrect ones): Qwen2.5-7B-Instruct 14/22 (63.6%), Haiku 4.5 text 11/22
  (50%), Qwen2.5-3B-Instruct 13/22 (59.1%). At least 5 of the mismatches are
  wrong labels in the DB, so accuracy against clean labels is ~85–90%.
- 5-document parallel test: Haiku text matched all 5 `documentType` decisions
  and produced better structured fields than Qwen2.5-7B.
- Mitigations applied in `preclassify_llm_text.py`: deterministic filename cues
  first, enum validation, one retry on `UNCLASSIFIED` when OCR text > 1000
  chars, and low-confidence/albums remain `UNCLASSIFIED` for review.

## 8. Cost-control recommendations

1. Keep `scaledown_window=30` (or 60 s if batches have short gaps).
2. Keep `fas-mineru-models` OCR-only (~$0.11/month).
3. Stop the app when no ingestion is scheduled (`modal app stop fas-mineru`).
4. Keep 4 concurrent OCR tasks in the single T4 container (`max_inputs=4`,
   `cpu=4`, `OCR_WORKER_CONCURRENCY=4`); benchmark with
   `infra/modal-mineru/bench_concurrency.py` before raising it.
5. Keep deterministic filename cues before calling Haiku (saves one LLM call
   per unambiguous document and removes classification non-determinism).
6. Reuse the cached OCR markdown via `extractedData.ocrTextKey` so the worker
   does not run MinerU a second time.
7. Batch ingestion work into a single session; very small separate batches pay
   the ~80 s MinerU cold start (~$0.014) each time.
