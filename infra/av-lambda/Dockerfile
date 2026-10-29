# Lambda antivirus (ClamAV) como imagen de contenedor.
#
# Estrategia de firmas: la CDN de ClamAV (Cloudflare) devuelve 403 "Blocked by
# CDN" a freshclam en muchos entornos (versiones consideradas antiguas, rate
# limit, región). Para NO depender de la CDN en build-time, tomamos las firmas
# YA HORNEADAS de la imagen oficial clamav/clamav (que las trae en
# /var/lib/clamav) y las copiamos a la imagen Lambda. El formato .cvd es
# retrocompatible, así que el clamscan de la base Lambda las lee sin problema.

# ── Stage 1: fuente de firmas (imagen oficial, trae main/daily/bytecode.cvd) ──
FROM clamav/clamav:stable AS sigs

# ── Stage 2: runtime Lambda + motor clamscan + firmas copiadas ──
FROM public.ecr.aws/lambda/python:3.12

# Motor de ClamAV (clamscan) desde el repo de Amazon Linux 2023.
RUN dnf install -y clamav && dnf clean all

# Config mínima (clamscan necesita el directorio de la base de firmas).
RUN mkdir -p /var/lib/clamav

# Copia las firmas horneadas de la imagen oficial (sin tocar la CDN).
COPY --from=sigs /var/lib/clamav/ /var/lib/clamav/

# Dependencias Python del handler.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Handler.
COPY handler.py ${LAMBDA_TASK_ROOT}/

CMD ["handler.handler"]
