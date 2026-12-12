"""Despliegue Modal del OCR MinerU para FAS (GPU T4, escala a 0).

Despliegue:
    modal deploy infra/modal-mineru/modal_app.py

El endpoint resultante se pone en la variable de entorno del worker:
    MINERU_URLS=https://<usuario>--fas-mineru-web-app-eu.<region>.modal.run:advanced
    MINERU_API_KEY=<MODAL_API_TOKEN>

Ubicación (modalidad europea):
    region="eu"          -> el contenedor se ejecuta en el Espacio Económico Europeo
    routing_region="eu-west" -> las peticiones entran por Dublín (UE)

Ambos ajustes son estrictos: Modal no mueve la carga fuera de esas regiones.
Se usa una función nueva (web_app_eu) porque routing_region sólo puede fijarse
al crear la función; no se puede cambiar en un redespliegue posterior.

ATENCIÓN: region="eu" no equivale a una región AWS concreta (p. ej. eu-west-3),
y los logs/payloads grandes (>2 MiB) se almacenan en EE. UU. según la política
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
    volumes={"/models": models},
    secrets=[token],
    timeout=900,
    max_containers=1,          # el estado de los tasks vive en memoria del proceso
    scaledown_window=600,      # 10 min sin peticiones antes de apagar (evita cold starts en tandas largas)
    region="eu",               # cómputo en el Espacio Económico Europeo (no región AWS concreta)
    routing_region="eu-west",  # entrada de peticiones por Dublín (UE)
)
@modal.concurrent(max_inputs=3)  # 3 OCR tasks can run in one T4 container
@modal.asgi_app()
def web_app_eu():
    import sys
    sys.path.insert(0, "/app")  # server.py se copia a /app en la imagen
    import server  # noqa: F401
    return server.app
