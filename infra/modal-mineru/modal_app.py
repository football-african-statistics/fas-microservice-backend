"""Despliegue Modal del OCR MinerU para FAS (GPU T4, escala a 0).

El LLM de clasificacion y extraccion corre en Bedrock Haiku 4.5 (texto),
por lo que este contenedor solo sirve OCR. El volumen `fas-mineru-models`
contiene unicamente los dos GGUF de MinerU y no se expone /llm/v1/*.

Despliegue:
    modal deploy infra/modal-mineru/modal_app.py

El endpoint resultante se pone en la variable de entorno del worker:
    MINERU_URLS=https://<usuario>--fas-mineru-web-app-eu.<region>.modal.run:advanced
    MINERU_API_KEY=<MODAL_API_TOKEN>

Ubicacion (modalidad europea):
    region="eu"          -> el contenedor se ejecuta en el Espacio Economico Europeo
    routing_region="eu-west" -> las peticiones entran por Dublin (UE)

Ambos ajustes son estrictos: Modal no mueve la carga fuera de esas regiones.
Se usa una funcion nueva (web_app_eu) porque routing_region solo puede fijarse
al crear la funcion; no se puede cambiar en un redespliegue posterior.

ATENCION: region="eu" no equivale a una region AWS concreta (p. ej. eu-west-3),
y los logs/payloads grandes (>2 MiB) se almacenan en EE. UU. segun la politica
de residencia de datos de Modal.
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
    cpu=4,                     # preprocesado de PDF/imagenes en mineru-kit
    volumes={"/models": models},  # solo los 2 GGUF de MinerU (1.24 GB)
    secrets=[token],
    timeout=900,
    max_containers=1,          # el estado de los tasks vive en memoria del proceso
    scaledown_window=30,       # apagar 30 s tras la ultima peticion (ahorro de T4)
    region="eu",               # computo en el Espacio Economico Europeo (no region AWS concreta)
    routing_region="eu-west",  # entrada de peticiones por Dublin (UE)
)
@modal.concurrent(max_inputs=6)  # 6 OCR tasks in one T4 container (~4 GB VRAM)
@modal.asgi_app()
def web_app_eu():
    import sys
    sys.path.insert(0, "/app")  # server.py se copia a /app en la imagen
    import server  # noqa: F401
    return server.app
