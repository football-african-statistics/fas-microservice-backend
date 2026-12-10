"""
Lambda antivirus (ClamAV) disparada por eventos s3:ObjectCreated.

Por cada objeto nuevo en el bucket:
  1. Lo descarga a /tmp.
  2. Lo escanea con clamscan (ClamAV empaquetado en la imagen).
  3. Etiqueta el objeto con `av-status` = CLEAN | INFECTED | ERROR y metadatos.
  4. Si está infectado, lo mueve a un prefijo de cuarentena y borra el original.

Es TRANSVERSAL: no conoce ningún dominio. Cualquier subida al bucket (media,
avatares, logos, CVs…) se escanea automáticamente. El backend solo lee la tag
`av-status` para decidir si publica/transcodifica/modera.

Variables de entorno:
  CLAMAV_DB_PATH    Ruta de la base de firmas (default /var/lib/clamav).
  QUARANTINE_PREFIX Prefijo de cuarentena (default "quarantine/").
  MAX_BYTES         Si >0, escanea solo los primeros N bytes (archivos grandes).
  SKIP_PREFIXES     Prefijos a ignorar, separados por coma (p.ej. "quarantine/,media/*/hls/").
"""

import json
import os
import subprocess
import urllib.parse
import boto3

s3 = boto3.client("s3")

CLAMAV_DB_PATH = os.environ.get("CLAMAV_DB_PATH", "/var/lib/clamav")
QUARANTINE_PREFIX = os.environ.get("QUARANTINE_PREFIX", "quarantine/")
MAX_BYTES = int(os.environ.get("MAX_BYTES", "0"))
# Temp prefixes must never trigger AV. Textract (removed from the backend) used
# `textract-input/` objects that could disappear before PutObjectTagging.
DEFAULT_SKIP_PREFIXES = "quarantine/,textract-input/"
SKIP_PREFIXES = [
    p.strip()
    for p in os.environ.get("SKIP_PREFIXES", DEFAULT_SKIP_PREFIXES).split(",")
    if p.strip()
]
# Even if a deployed Lambda still has the old SKIP_PREFIXES value, enforce the
# temporary-input exclusions locally.
for _required_prefix in ("textract-input/",):
    if _required_prefix not in SKIP_PREFIXES:
        SKIP_PREFIXES.append(_required_prefix)

# OBS-13 (event-driven): si AV_EVENTS_QUEUE_URL está definido, tras escanear se
# publica el veredicto en esa cola SQS para que el backend reaccione al instante
# (en vez de sondear la tag). Si no está, el backend sigue con su poller.
AV_EVENTS_QUEUE_URL = os.environ.get("AV_EVENTS_QUEUE_URL", "")
_sqs = boto3.client("sqs") if AV_EVENTS_QUEUE_URL else None


def _publish_event(bucket: str, key: str, status: str, signature: str = "") -> None:
    """Publica el resultado del escaneo en SQS. Best-effort: nunca rompe el escaneo."""
    if not _sqs:
        return
    try:
        body = {
            "type": "av-scan-completed",
            "bucket": bucket,
            "key": key,
            "avStatus": status,
            "avSignature": signature,
        }
        _sqs.send_message(QueueUrl=AV_EVENTS_QUEUE_URL, MessageBody=json.dumps(body))
    except Exception as e:  # noqa: BLE001
        print(f"WARN no se pudo publicar evento AV para {key}: {e}")


def _should_skip(key: str) -> bool:
    """Evita re-escanear objetos en cuarentena o prefijos excluidos (p.ej. HLS)."""
    for pat in SKIP_PREFIXES:
        if pat.endswith("*"):
            if key.startswith(pat[:-1]):
                return True
        elif "/*/" in pat:
            # patrón simple tipo media/*/hls/ : compara el primer y último tramo
            head, _, tail = pat.partition("/*/")
            if key.startswith(head) and tail in key:
                return True
        elif key.startswith(pat):
            return True
    return False


def _download(bucket: str, key: str, dest: str) -> None:
    if MAX_BYTES > 0:
        # Escaneo parcial: solo la cabecera del archivo (útil para video grande).
        obj = s3.get_object(Bucket=bucket, Key=key, Range=f"bytes=0-{MAX_BYTES - 1}")
        body = obj["Body"].read()
        with open(dest, "wb") as f:
            f.write(body)
    else:
        s3.download_file(bucket, key, dest)


def _scan(path: str):
    """Ejecuta clamscan. Devuelve (clean: bool, signature: str|None)."""
    result = subprocess.run(
        ["clamscan", "--no-summary", "--stdout", f"--database={CLAMAV_DB_PATH}", path],
        capture_output=True,
        text=True,
    )
    # clamscan: rc 0 = limpio, rc 1 = infectado, rc 2 = error.
    if result.returncode == 0:
        return True, None
    if result.returncode == 1:
        sig = None
        for line in result.stdout.splitlines():
            if line.endswith("FOUND"):
                # formato: "<path>: <Signature> FOUND"
                sig = line.split(":", 1)[1].strip().rsplit(" FOUND", 1)[0].strip()
                break
        return False, sig or "UNKNOWN"
    raise RuntimeError(f"clamscan error rc={result.returncode}: {result.stderr.strip()}")


def _tag(bucket: str, key: str, status: str, signature: str = "") -> None:
    tagset = [{"Key": "av-status", "Value": status}]
    if signature:
        # Las tags no admiten algunos caracteres; se recorta y sanea.
        safe = "".join(c for c in signature if c.isalnum() or c in "._-")[:255]
        tagset.append({"Key": "av-signature", "Value": safe})
    s3.put_object_tagging(Bucket=bucket, Key=key, Tagging={"TagSet": tagset})


def _quarantine(bucket: str, key: str) -> None:
    dest = QUARANTINE_PREFIX + key
    s3.copy_object(Bucket=bucket, CopySource={"Bucket": bucket, "Key": key}, Key=dest)
    _tag(bucket, dest, "INFECTED")
    s3.delete_object(Bucket=bucket, Key=key)


def handler(event, _context):
    results = []
    for record in event.get("Records", []):
        bucket = record["s3"]["bucket"]["name"]
        key = urllib.parse.unquote_plus(record["s3"]["object"]["key"])

        if _should_skip(key):
            print(f"SKIP {key}")
            results.append({"key": key, "status": "SKIPPED"})
            continue

        local = "/tmp/" + os.path.basename(key)
        try:
            _download(bucket, key, local)
            clean, signature = _scan(local)
            if clean:
                _tag(bucket, key, "CLEAN")
                print(f"CLEAN {key}")
                results.append({"key": key, "status": "CLEAN"})
                _publish_event(bucket, key, "CLEAN")
            else:
                _quarantine(bucket, key)
                print(f"INFECTED {key} -> {signature} (quarantined)")
                results.append({"key": key, "status": "INFECTED", "signature": signature})
                # Se publica la key ORIGINAL (el backend conoce el asset por ella;
                # el objeto ya no existe ahí porque se movió a cuarentena).
                _publish_event(bucket, key, "INFECTED", signature or "")
        except Exception as e:  # noqa: BLE001
            # No se pudo escanear: se marca ERROR para que el backend no publique.
            try:
                _tag(bucket, key, "ERROR")
            except Exception:  # noqa: BLE001
                pass
            print(f"ERROR {key}: {e}")
            results.append({"key": key, "status": "ERROR", "error": str(e)})
            _publish_event(bucket, key, "ERROR")
        finally:
            if os.path.exists(local):
                os.remove(local)

    return {"results": results}
