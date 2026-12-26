"""Proxy HTTP con autenticacion delante de mineru-kit api-server.

Arranca dentro del mismo contenedor T4:
  1. llama-server (MinerU2.5 1.2B Q8) en :30002  — OCR
  2. mineru-kit api-server en :8000 apuntando a ese VLM

Expone la API v1 de MinerU tal cual para el worker FAS. La clasificacion y la
extraccion de campos las hace Bedrock Haiku 4.5 (texto) fuera de este contenedor.
"""
import os
import subprocess
import time

import httpx
import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse

MODEL_DIR = os.environ.get("MODEL_DIR", "/models")
VLM_PORT = int(os.environ.get("VLM_PORT", "30002"))
API_PORT = int(os.environ.get("API_PORT", "8000"))
PROXY_PORT = int(os.environ.get("PROXY_PORT", "8080"))
TOKEN = os.environ.get("MODAL_API_TOKEN", "")

GGUF = f"{MODEL_DIR}/MinerU2.5-Pro-2605-1.2B-Q8_0.gguf"
MMPROJ = f"{MODEL_DIR}/mmproj-MinerU2.5-Pro-2605-1.2B-Q8_0.gguf"

app = FastAPI(title="FAS MinerU OCR proxy")
procs: list[subprocess.Popen] = []


def wait_http(url: str, timeout: int = 300) -> None:
    deadline = time.time() + timeout
    while deadline - time.time() > 0:
        try:
            if httpx.get(url, timeout=3).status_code < 500:
                return
        except Exception:
            pass
        time.sleep(2)
    raise RuntimeError(f"endpoint no respondio a tiempo: {url}")


@app.on_event("startup")
async def startup() -> None:
    if not os.path.isfile(GGUF) or not os.path.isfile(MMPROJ):
        raise RuntimeError(f"modelos no encontrados en {MODEL_DIR}")

    # Los subprocesos heredan este LD_LIBRARY_PATH: sin las rutas NVIDIA,
    # llama.cpp no encuentra libcuda.so y cae a CPU.
    ld = os.environ.get("LD_LIBRARY_PATH", "")
    for p in ("/usr/local/nvidia/lib64", "/usr/local/nvidia/lib", "/usr/local/cuda/lib64"):
        if p not in ld.split(":"):
            ld = f"{p}:{ld}" if ld else p
    os.environ["LD_LIBRARY_PATH"] = ld
    os.environ["GGML_LOG_LEVEL"] = "debug"

    procs.append(subprocess.Popen([
        # Ruta real: llama.cpp descubre libggml-cuda.so junto al binario,
        # un symlink en /usr/local/bin le haria buscar en el directorio equivocado.
        "/opt/llama/llama-server",
        "--model", GGUF,
        "--mmproj", MMPROJ,
        "--host", "0.0.0.0", "--port", str(VLM_PORT),
        "-ngl", "99", "-c", "16384", "-np", "6",
        "--alias", "mineru", "--special",
    ]))
    wait_http(f"http://127.0.0.1:{VLM_PORT}/health")

    procs.append(subprocess.Popen([
        "mineru-kit", "api-server",
        "--host", "0.0.0.0", "--port", str(API_PORT),
        "--tier", "advanced", "--concurrency", "6",
        "--vlm-server-url", f"http://127.0.0.1:{VLM_PORT}/v1",
        "--vlm-model", "mineru", "--vlm-max-concurrency", "6",
    ]))
    wait_http(f"http://127.0.0.1:{API_PORT}/v1/health")


@app.on_event("shutdown")
async def shutdown() -> None:
    for p in procs:
        p.terminate()
    for p in procs:
        try:
            p.wait(timeout=10)
        except subprocess.TimeoutExpired:
            p.kill()


@app.middleware("http")
async def auth(request: Request, call_next):
    if TOKEN and request.headers.get("authorization") != f"Bearer {TOKEN}":
        return JSONResponse({"detail": "Unauthorized"}, status_code=401)
    return await call_next(request)


@app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
async def proxy(path: str, request: Request):
    url = f"http://127.0.0.1:{API_PORT}/{path}"
    headers = {k: v for k, v in request.headers.items()
               if k.lower() not in ("host", "authorization", "content-length")}
    async with httpx.AsyncClient(timeout=httpx.Timeout(900.0)) as client:
        upstream = await client.request(
            request.method, url, params=request.query_params,
            content=await request.body(), headers=headers,
        )
    return StreamingResponse(
        iter([upstream.content]),
        status_code=upstream.status_code,
        headers=dict(upstream.headers),
        media_type=upstream.headers.get("content-type"),
    )


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=PROXY_PORT)
