# Antivirus (ClamAV) — S3-triggered Lambda

**Global, automatic antivirus scanning** of any file uploaded to the
`fas-platform-media` bucket. It is not tied to the media domain: it covers media
assets, profile photos, logos, CVs, and any other object entering the bucket.

## How it works

```
Upload (presigned PUT) → S3 → s3:ObjectCreated event → Lambda (ClamAV)
                                                            │
                                      ┌─────────────────────┴─────────────────────┐
                                      │ clean     → tag av-status=CLEAN            │
                                      │ infected  → move to quarantine/… + delete  │
                                      │             original, tag av-status=INFECTED│
                                      │ error     → tag av-status=ERROR            │
                                      └────────────────────────────────────────────┘
```

ClamAV runs **inside the Lambda** (packaged in the container image in ECR). It does
not consume application instance RAM and it does not run locally.

The backend reads the object's `av-status` tag to decide whether to publish,
transcode, or moderate. An asset should only advance when `av-status=CLEAN`.

## Files

| File | Purpose |
|---|---|
| `handler.py` | Lambda handler: download, scan, tag, quarantine. |
| `Dockerfile` | Image: Lambda Python 3.12 base + ClamAV + baked-in signatures + handler. |
| `requirements.txt` | Python dependencies (boto3). |
| `deploy.sh` | Build + push to ECR + function update. **Also refreshes signatures.** |
| `create_lambda.sh` | Creates (once) the IAM role, function, S3 permission, and bucket notification. |

## Initial deployment

```bash
cd infra/av-lambda
AWS_PROFILE=fas AWS_REGION=eu-west-3 ./deploy.sh         # builds and uploads the image
AWS_PROFILE=fas AWS_REGION=eu-west-3 ./create_lambda.sh  # creates function + S3 trigger
```

## Updating virus signatures

Signatures are NOT downloaded from the ClamAV CDN at build time (that CDN returns
403 "Blocked by CDN" in many environments). Instead, the Dockerfile takes
signatures **already baked into** the official `clamav/clamav:stable` image
(multi-stage `COPY --from=sigs`). That image is published with recent signatures.

To keep them up to date, re-run `deploy.sh` periodically (weekly recommended, via
cron/CI). Since the build pulls `clamav/clamav:stable`, each rebuild picks up the
latest signatures from the official image and updates the function—without
touching the ClamAV CDN or the infrastructure.

## Lambda environment variables

| Var | Default | Description |
|---|---|---|
| `QUARANTINE_PREFIX` | `quarantine/` | S3 prefix where infected files are isolated. |
| `SKIP_PREFIXES` | `quarantine/,textract-input/` | Prefixes to ignore (comma-separated). `textract-input/` is always excluded because these are temporary objects that may be deleted before tagging. Also useful for `media/*/hls/`. |
| `MAX_BYTES` | `0` | If >0, scans only the first N bytes (partial scanning for large files such as video). |
| `CLAMAV_DB_PATH` | `/var/lib/clamav` | Signature database path inside the image. |

## Cost and operational notes

- Pay per invocation/duration (~$0–3/month at low-to-medium volume). There is no
  fixed cost for permanently reserved RAM.
- Cold start of several seconds to load signatures (~1 GB); acceptable for
  asynchronous scanning.
- The bucket notification is **replaced** in `create_lambda.sh`; if the bucket
  already had other notifications, merge them manually.
- `MAX_BYTES` is useful if you upload large videos and want to cap Lambda
  execution time/memory (header scanning).

## Lifecycle of quarantined objects (S3)

When ClamAV detects a threat, the handler **copies** the object to
`quarantine/<original-key>`, tags the copy with `av-status=INFECTED` (and the
detected signature), and **deletes the original**. The Lambda ignores the
`quarantine/` prefix (`SKIP_PREFIXES`), so it does not re-scan isolated objects.
These infected objects must NOT accumulate indefinitely in the bucket. They are
governed by an **S3 Lifecycle rule** on the media bucket
(`fas-platform-media-<account-id>`):

| Rule | Prefix | Action |
|---|---|---|
| `expire-quarantined-infected` | `quarantine/` | Expires (deletes) objects after **30 days**. Includes `NoncurrentVersionExpiration` of **7 days** as a safeguard: the bucket currently has **no versioning**, so it would only apply if enabled. |
| `abort-incomplete-multipart-uploads` | (whole bucket) | Aborts incomplete multipart uploads after **7 days** (hygiene/cost). |

The 30 days provide a window for forensic analysis or incident auditing before
purging the malicious file. Adjust the period according to your retention policy.

Apply/review the rule (idempotent):

```bash
# View the current configuration
aws s3api get-bucket-lifecycle-configuration \
  --bucket fas-platform-media-<account-id> --profile fasdev --region eu-west-3

# Apply (replaces the bucket's ENTIRE lifecycle configuration)
aws s3api put-bucket-lifecycle-configuration \
  --bucket fas-platform-media-<account-id> --profile fasdev --region eu-west-3 \
  --lifecycle-configuration file://lifecycle.json
```

`lifecycle.json`:

```json
{
  "Rules": [
    {
      "ID": "expire-quarantined-infected",
      "Filter": { "Prefix": "quarantine/" },
      "Status": "Enabled",
      "Expiration": { "Days": 30 },
      "NoncurrentVersionExpiration": { "NoncurrentDays": 7 }
    },
    {
      "ID": "abort-incomplete-multipart-uploads",
      "Filter": { "Prefix": "" },
      "Status": "Enabled",
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    }
  ]
}
```

> Note: `put-bucket-lifecycle-configuration` **replaces** the bucket's entire
> lifecycle configuration. If you add new rules, include the existing ones in the
> same document.
