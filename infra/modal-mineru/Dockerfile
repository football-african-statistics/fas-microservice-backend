# MinerU v1 API + llama.cpp VLM en una imagen publica para Modal (GPU T4).
# El worker FAS ya habla esta API: solo hay que apuntar MINERU_URLS al endpoint
# de Modal y poner MINERU_API_KEY. No se usa la imagen local `mineru:4`
# (27 GB, solo existe en el Docker de casa y Modal no puede descargarla).

FROM ghcr.io/ggml-org/llama.cpp:server-cuda AS vlm

FROM python:3.12-slim

# llama.cpp (binario + .so, incluido libggml-cuda.so) y CUDA runtime desde la
# imagen publica oficial.
COPY --from=vlm /app /opt/llama
COPY --from=vlm /usr/local/cuda/lib64 /usr/local/cuda/lib64
# libggml-cuda.so necesita NCCL; sin el .so el backend CUDA no carga y
# llama.cpp cae silenciosamente a CPU.
COPY --from=vlm /usr/lib/x86_64-linux-gnu/libnccl.so.2 /usr/lib/x86_64-linux-gnu/
COPY --from=vlm /usr/lib/x86_64-linux-gnu/libnccl.so.2.25.1 /usr/lib/x86_64-linux-gnu/
# Modal inyecta libcuda.so en /usr/local/nvidia/lib64; hay que conservar esa
# ruta o llama.cpp no ve la GPU ("no usable GPU found").
ENV LD_LIBRARY_PATH=/opt/llama:/usr/local/cuda/lib64:/usr/local/nvidia/lib64:/usr/local/nvidia/lib
RUN ln -sf /opt/llama/llama-server /usr/local/bin/llama-server

RUN apt-get update && apt-get install -y --no-install-recommends \
        libgomp1 libssl3 ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# mineru 4.2.2 (en Linux no exige torch) trae el CLI `mineru-kit`.
RUN python -m pip install --no-cache-dir \
        "mineru==4.2.2" fastapi uvicorn httpx

WORKDIR /app
COPY infra/modal-mineru/server.py /app/server.py

ENV MODEL_DIR=/models \
    VLM_PORT=30002 \
    API_PORT=8000 \
    PROXY_PORT=8080

EXPOSE 8080
CMD ["python", "/app/server.py"]
