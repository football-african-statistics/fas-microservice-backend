# Secure video delivery (HLS + CloudFront) — Infrastructure setup

This document describes the AWS infrastructure required for protected video
playback of the **MediaAsset** domain (data-ingestion-service).

The **backend code is already implemented**. What follows is account-level AWS
infrastructure (console or IaC) that **is not created from the repository** and
must be provisioned once. Until it exists, the service still starts: transcoding
is disabled (log `MediaConvert not configured`) and `mediaAssetPlaybackTicket`
returns a controlled error.

---

## Architecture

```
Admin uploads MP4  ──►  Private S3 bucket (fas-platform-media)
                          │
                    mediaAssetStartTranscode
                          │
                    AWS MediaConvert  ──►  HLS (.m3u8 + .ts segments)  ──►  Private S3 (media/<owner>/<id>/hls/)
                          │
Authorized viewer ──► mediaAssetPlaybackTicket ──► CloudFront Signed Cookies + manifestUrl
                          │
                    CloudFront (OAC, S3 blocked)  ──►  HLS player (hls.js / Safari)
```

Security properties:
- The S3 bucket is **private**; only CloudFront can read from it (Origin Access Control).
- The original MP4 is **never** exposed for playback; only the transcoded HLS output.
- HLS access requires short-lived **CloudFront signed cookies**, issued by the
  backend **only** after validating the user's role.

> Realistic note: this blocks direct download and unauthorized access. It does NOT
> prevent screen recording or a camera pointed at the screen (a physical limitation
> that no solution can avoid). Blocking software capture would require DRM (future
> phase; MediaConvert/MediaPackage + SPEKE provider).

---

## 1. CloudFront: key pair for signing (Signed Cookies/URLs)

1. Generate an RSA 2048 key pair:
   ```
   openssl genrsa -out cloudfront_private_key.pem 2048
   openssl rsa -pubout -in cloudfront_private_key.pem -out cloudfront_public_key.pem
   ```
2. In CloudFront → **Public keys**: upload `cloudfront_public_key.pem`. Note the
   **Public key ID** (starts with `K...`).
3. In CloudFront → **Key groups**: create a key group containing that public key.
4. Store the **private key** in Secrets Manager (or in the CodeBuild/EB environment
   variables). The backend reads it from `CLOUDFRONT_PRIVATE_KEY`.

The `Public key ID` from step 2 is the value of `CLOUDFRONT_KEY_PAIR_ID`.

## 2. CloudFront: distribution with OAC + restricted viewer access

1. Origin = the `fas-platform-media` S3 bucket with **Origin Access Control (OAC)**.
2. In the bucket policy, allow `s3:GetObject` **only** to that distribution's OAC
   (and remove any public access).
3. In the **Behavior** that serves the video prefix (for example, `/media/*`):
   - **Restrict viewer access = Yes**, Trusted key groups = the key group from step 1.
   - This requires every request to carry valid signed cookies/URLs.
4. `CDN_URL` = the distribution domain (for example, `https://dxxxx.cloudfront.net`
   or a custom CNAME). It already exists in the ingestion `.env`.
5. (Optional) `CLOUDFRONT_DISTRIBUTION_ID` for cache invalidations.

## 3. AWS Elemental MediaConvert

1. Create an **IAM role** for MediaConvert with read/write permissions on the
   `fas-platform-media` bucket (get the input MP4, put the output HLS). Note its ARN
   → `MEDIACONVERT_ROLE_ARN`.
2. Get the MediaConvert **account endpoint** (specific to each account/region):
   ```
   aws mediaconvert describe-endpoints --region eu-west-3
   ```
   The `Url` value → `MEDIACONVERT_ENDPOINT`.
3. (Optional) If you use a specific on-demand/reserved queue, its ARN →
   `MEDIACONVERT_QUEUE_ARN`. If omitted, it uses the Default queue.
4. Ensure the service credentials (`AWS_S3_ACCESS_KEY_ID` /
   `AWS_S3_SECRET_ACCESS_KEY`, already present) can call
   `mediaconvert:CreateJob` and `mediaconvert:GetJob`, plus `iam:PassRole` on the
   role from step 1.

## 4. (Recommended) Job completion notification

The backend marks `READY` in two ways:
- **Polling**: call `mediaAssetSyncTranscode(id)` until the state is READY/FAILED.
- **Event-driven (better)**: configure an **EventBridge rule** on
  `MediaConvert Job State Change` (COMPLETE/ERROR) that invokes a webhook/Lambda
  which resolves the `mediaAssetId` (by jobId) and triggers
  `SyncTranscodeStatusCommand`. (The webhook/Lambda remains an integration task;
  the command already exists.)

---

## Environment variables (summary)

| Variable | Required | Purpose |
|---|---|---|
| `S3_BUCKET` | yes (already exists) | media bucket (private) |
| `AWS_REGION` | yes (already exists) | AWS region |
| `AWS_S3_ACCESS_KEY_ID` / `AWS_S3_SECRET_ACCESS_KEY` | yes (already exists) | S3 + MediaConvert credentials |
| `CDN_URL` | yes (already exists) | CloudFront domain for composing signed URLs |
| `CLOUDFRONT_DISTRIBUTION_ID` | optional (already exists) | cache invalidations |
| `CLOUDFRONT_KEY_PAIR_ID` | **new** | CloudFront public key ID (signing) |
| `CLOUDFRONT_PRIVATE_KEY` | **new** | private key PEM (signing). Supports escaped `\n` |
| `MEDIACONVERT_ENDPOINT` | **new** | account MediaConvert endpoint |
| `MEDIACONVERT_ROLE_ARN` | **new** | IAM role assumed by MediaConvert |
| `MEDIACONVERT_QUEUE_ARN` | **new, optional** | specific queue (otherwise Default) |
| `PLAYBACK_ALLOWED_ROLES` | **new, optional** | CSV of roles allowed to play. Default: `SUPER_ADMIN,CLUB_ADMIN,MEDIA,PREMIUM,BETTING,AGENT,SCOUT,ACADEMY` |

Without `CLOUDFRONT_KEY_PAIR_ID`/`CLOUDFRONT_PRIVATE_KEY` →
`mediaAssetPlaybackTicket` returns "protected delivery not configured".
Without `MEDIACONVERT_ENDPOINT`/`MEDIACONVERT_ROLE_ARN` → transcoding is disabled
(no-op; the service starts normally).

---

## GraphQL operations in the domain

Generic asset upload (images/videos for any entity):
- `mediaAssetRequestUpload(input)` → `{ uploadUrl, key, expiresIn }` (presigned PUT to S3)
- `mediaAssetCreate(input)` → persists the asset (derives `kind` from contentType)
- `mediaAssets(ownerType, ownerId, status, page, limit)` / `mediaAsset(id)` → query
- `mediaAssetDelete(id)`

Protected HLS video:
- `mediaAssetStartTranscode(id)` → triggers MediaConvert MP4→HLS (admin)
- `mediaAssetSyncTranscode(id)` → syncs job state (admin / webhook)
- `mediaAssetPlaybackTicket(id)` → **requires login + authorized role**; returns
  `{ manifestUrl, cookies[], expiresIn }`. The frontend sets the cookies on the
  CDN domain and loads `manifestUrl` in an HLS player.

## Player flow (frontend, outside this repository)

1. Call `mediaAssetPlaybackTicket(id)`.
2. Set each `{name,value}` cookie for the CloudFront domain (requires the frontend
   and CDN to share a domain/subdomain, or use `document.cookie` with the CDN
   domain and `Secure`).
3. Load `manifestUrl` with **hls.js** (Chrome/Firefox) or native `<video>` (Safari),
   using `xhrSetup`/`withCredentials` so cookies are sent to CloudFront.
