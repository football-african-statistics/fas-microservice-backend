"""Proxy HTTP con autenticacion delante de mineru-kit api-server.

Arranca dentro del mismo contenedor:
  1. llama-server (MinerU2.5 1.2B Q8) en :30002
  2. mineru-kit api-server en :8000 apuntando a ese VLM

y expone la API v1 de MinerU con Bearer token. Así el worker FAS usa su
MineruAdapter sin cambios (MINERU_URLS + MINERU_API_KEY).
"""
import os
import subprocess
import time
import asyncio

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

app = FastAPI(title="FAS MinerU proxy")
procs: list[subprocess.Popen] = []


def wait_http(url: str, timeout: int = 300) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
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
        "-ngl", "99", "-c", "8192", "-np", "1",
        "--alias", "mineru", "--special",
    ]))
    wait_http(f"http://127.0.0.1:{VLM_PORT}/health")

    procs.append(subprocess.Popen([
        "mineru-kit", "api-server",
        "--host", "0.0.0.0", "--port", str(API_PORT),
        "--tier", "advanced", "--concurrency", "2",
        "--vlm-server-url", f"http://127.0.0.1:{VLM_PORT}/v1",
        "--vlm-model", "mineru", "--vlm-max-concurrency", "1",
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


@app.get("/debug-gpu")
async def debug_gpu():
    """Diagnostico temporal: entorno CUDA dentro del contenedor Modal."""
    import glob
    import shutil
    out = {
        "LD_LIBRARY_PATH": os.environ.get("LD_LIBRARY_PATH"),
        "nvidia_smi": None,
        "libcuda": glob.glob("/usr/local/nvidia/lib64/libcuda*")
                   + glob.glob("/usr/lib/x86_64-linux-gnu/libcuda*"),
        "cuda_libs": len(glob.glob("/usr/local/cuda/lib64/*")),
        "ggml_cuda": glob.glob("/opt/llama/*cuda*"),
        "llama_bin": os.path.realpath("/opt/llama/llama-server"),
        "ldd_cuda": None,
    }
    try:
        out["ldd_cuda"] = subprocess.check_output(
            ["ldd", "/opt/llama/libggml-cuda.so"], text=True, timeout=10,
        )
    except Exception as e:
        out["ldd_cuda"] = f"error: {e}"
    if shutil.which("nvidia-smi"):
        try:
            out["nvidia_smi"] = subprocess.check_output(
                ["nvidia-smi", "-L"], text=True, timeout=10,
            )
        except Exception as e:
            out["nvidia_smi"] = f"error: {e}"
    return out


@app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
async def proxy(path: str, request: Request):
    url = f"http://127.0.0.1:{API_PORT}/{path}"
    headers = {k: v for k, v in request.headers.items()
               if k.lower() not in ("host", "authorization", "content-length")}
    async with httpx.AsyncClient(timeout=httpx.Timeout(300.0)) as client:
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
