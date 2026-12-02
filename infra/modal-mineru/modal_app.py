"""Despliegue Modal del OCR MinerU para FAS (GPU T4, escala a 0).

Despliegue:
    modal deploy infra/modal-mineru/modal_app.py

El endpoint resultante se pone en la variable de entorno del worker:
    MINERU_URLS=https://<usuario>--fas-mineru-web-app.modal.run:advanced
    MINERU_API_KEY=<MODAL_API_TOKEN>
"""
from pathlib import Path

import modal

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent

app = modal.App("fas-mineru")

image = modal.Image.from_dockerfile(
    str(HERE / "Dockerfile"),
    context_dir=str(REPO),
)

models = modal.Volume.from_name("fas-mineru-models", create_if_missing=True)
token = modal.Secret.from_name("fas-mineru-token")


@app.function(
    image=image,
    gpu="t4",
    volumes={"/models": models},
    secrets=[token],
    timeout=900,
    max_containers=1,          # el estado de los tasks vive en memoria del proceso
    scaledown_window=300,      # segundos sin peticiones antes de apagar el contenedor
)
@modal.asgi_app()
def web_app():
    import sys
    sys.path.insert(0, "/app")  # server.py se copia a /app en la imagen
    import server  # noqa: F401
    return server.app
