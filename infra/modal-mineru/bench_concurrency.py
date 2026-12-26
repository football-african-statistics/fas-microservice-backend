# -*- coding: utf-8 -*-
"""Benchmark OCR concurrency on the deployed Modal T4 MinerU endpoint.

Does NOT touch the DB or S3. Submits N sample documents from Signal Media with
K parallel workers and reports wall clock, p50/p95 latency, throughput and the
estimated T4 GPU cost per document.

Deploy each concurrency level first (max_inputs / --concurrency / -np), then:
    python3 infra/modal-mineru/bench_concurrency.py \
        --base-url https://<app>--fas-mineru-web-app-eu.<region>.modal.run \
        --token "$MODAL_API_TOKEN" --workers 6 --samples 18
"""
import argparse
import hashlib
import io
import json
import os
import re
import statistics
import threading
import time
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

HERE = Path(__file__).resolve().parent
MEDIA = HERE.parent.parent / ".kiro" / "Progreso" / "Signal Media"
T4_EU_RATE_PER_SEC = 0.00017  # $0.54/h * 1.15 EU multiplier
LOCK = threading.Lock()


def log(msg):
    with LOCK:
        print(msg, flush=True)


def http_json(method, url, body=None, headers=None, timeout=600):
    h = dict(headers or {})
    data = None
    if body is not None:
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        h.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, headers=h, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def samples(count, source):
    seen = set()
    pdfs, imgs = [], []
    for p in sorted(source.rglob("*"), reverse=True):
        ext = p.suffix.lower()
        if ext not in (".pdf", ".jpg", ".jpeg", ".png") or not p.is_file():
            continue
        if p.stat().st_size > 20 * 1024 * 1024:
            continue
        h = hashlib.sha256(p.read_bytes()).hexdigest()
        if h in seen:
            continue
        seen.add(h)
        (pdfs if ext == ".pdf" else imgs).append(p)
        if len(pdfs) + len(imgs) >= count * 4:
            break
    out = []
    for i in range(count):
        pool = pdfs if i % 3 == 0 else imgs
        if not pool:
            pool = pdfs or imgs
        if pool:
            out.append(pool[i % len(pool)])
    return out


def ocr_one(path, base, headers, tier, poll_interval):
    t0 = time.time()
    data = path.read_bytes()
    fname = re.sub(r"[^A-Za-z0-9._-]", "_", path.name)
    body = {"files": [{"file_name": fname, "bytes": len(data)}],
            "output_formats": ["default"]}
    if tier:
        body["tier"] = tier
    task = json.loads(http_json("POST", base + "/v1/tasks", body, headers))
    tid, fid = task["task_id"], task["files"][0]["file_id"]
    http_json("PUT", f"{base}/v1/tasks/{tid}/uploads/{fid}", data,
              {**headers, "Content-Type": "application/octet-stream"})
    for _ in range(300):
        time.sleep(poll_interval)
        st = json.loads(http_json("GET", f"{base}/v1/tasks/{tid}", None, headers, 40))
        f = next((x for x in st.get("files", []) if x.get("status") == "completed"), None)
        if f:
            blob = http_json("GET", f"{base}/v1/files/{f['file_id']}/content", None, headers)
            z = zipfile.ZipFile(io.BytesIO(blob))
            md = next((z.read(n).decode("utf-8", "replace")
                       for n in z.namelist() if n.endswith(".md")), "")
            return {"name": path.name, "seconds": round(time.time() - t0, 1),
                    "chars": len(md), "task": tid}
        if st.get("status") == "failed":
            raise RuntimeError(f"OCR failed: {st}")
    raise RuntimeError("OCR timeout")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="https://ocr.fas-dev.site")
    ap.add_argument("--token", default=os.environ.get("MODAL_API_TOKEN", ""))
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--samples", type=int, default=18)
    ap.add_argument("--tier", default="advanced")
    ap.add_argument("--poll-interval", type=float, default=2.0)
    ap.add_argument("--source", default=str(MEDIA))
    args = ap.parse_args()

    base = args.base_url.rstrip("/")
    headers = {"ngrok-skip-browser-warning": "true"}
    if args.token:
        headers["Authorization"] = f"Bearer {args.token}"
    paths = samples(args.samples, Path(args.source))
    if not paths:
        raise SystemExit(f"No sample files found in {args.source}")
    log(f"base={base} | workers={args.workers} | samples={len(paths)} | tier={args.tier}")

    t0 = time.time()
    results, errors = [], []
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = {pool.submit(ocr_one, p, base, headers, args.tier, args.poll_interval): p
                for p in paths}
        for fut in as_completed(futs):
            p = futs[fut]
            try:
                r = fut.result()
                results.append(r)
                log(f"  OK {r['seconds']:6.1f}s {r['chars']:6d} chars  {p.name[:70]}")
            except Exception as e:
                errors.append((p.name, str(e)[:150]))
                log(f"  ERR {p.name[:70]}: {type(e).__name__} {str(e)[:100]}")

    wall = time.time() - t0
    lat = sorted(r["seconds"] for r in results)
    p50 = statistics.median(lat) if lat else 0
    p95 = lat[min(len(lat) - 1, int(len(lat) * 0.95))] if lat else 0
    cost = wall * T4_EU_RATE_PER_SEC
    per_doc = cost / len(paths)
    print("\n=== RESULT ===")
    print(f"level (workers):     {args.workers}")
    print(f"completed / errors:  {len(results)} / {len(errors)}")
    print(f"wall clock:          {wall:.1f} s ({len(paths) / max(wall, 1) * 60:.1f} docs/min)")
    print(f"latency p50 / p95:   {p50:.1f} s / {p95:.1f} s")
    print(f"avg OCR chars:       {statistics.mean(r['chars'] for r in results):.0f}" if results else "")
    print(f"est. T4 GPU cost:    ${cost:.4f} total, ${per_doc:.4f}/doc (EU rate ${T4_EU_RATE_PER_SEC}/s)")
    if errors:
        print("errors:")
        for name, err in errors:
            print(f"  {name}: {err}")


if __name__ == "__main__":
    main()
