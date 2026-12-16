# AWS architecture

Last verified: **2026-12-16** against AWS account `456197019264`, region
`eu-west-3`, and the backend source code.

The diagrams use Mermaid, so they render directly in GitHub/GitLab Markdown and
can be exported to SVG/PNG. They intentionally separate runtime traffic, async
processing, and CI/CD.

## Legend

- Solid arrow: connection confirmed in source code or deployed configuration.
- Dotted arrow: resource or connection to verify before relying on it in a
  production environment.
- Database/storage nodes show logical resources; the deployment may use
  environment-specific names.

## 1. Runtime overview

```mermaid
flowchart LR
  user["Web and admin users"]
  amplify["AWS Amplify<br/>fas-web-client"]
  route53["Route 53<br/>fas-dev.site"]

  subgraph eb["Elastic Beanstalk - single EC2 t4g.small"]
    nginx["Nginx and Certbot<br/>TLS termination"]
    gateway["GraphQL gateway<br/>:3000"]
    websocket["WebSocket service<br/>GraphQL/WS :3006<br/>gRPC :50051"]
    auth["Auth<br/>:3001"]
    geography["Geography<br/>:3000"]
    teams["Teams<br/>:3002"]
    membership["Membership<br/>:3003"]
    competitions["Competitions<br/>:3004"]
    ingestion["Data ingestion<br/>:3005"]
    news["News<br/>:3007"]
    fascast["FASCAST<br/>:3008"]
  end

  rds[("Amazon RDS PostgreSQL 16<br/>fas-db - 8 service databases")]
  teamsdb[("fas_teams<br/>direct read-only-by-convention")]
  mongodb[("MongoDB - optional / external<br/>geography read model")]
  redis[("Redis<br/>ElastiCache or configured endpoint")]
  media[("Amazon S3<br/>fas-platform-media-...")]
  cloudfront["Amazon CloudFront<br/>E2337PYTXLLPM5 + OAC<br/>signed URLs and cookies"]
  cognito["Amazon Cognito<br/>fas-user-pool"]
  ses["Amazon SES<br/>transactional email"]
  scanner["AWS Lambda<br/>fas-av-scanner"]
  avqueue["Amazon SQS<br/>fas-av-scan-events + DLQ"]
  mediaconvert["AWS Elemental MediaConvert"]
  events["Amazon EventBridge<br/>MediaConvert job state"]
  mcqueue["Amazon SQS<br/>fas-mediaconvert-events + DLQ"]
  ocr["MinerU on Modal<br/>active OCR adapter"]
  llm["LLM extraction<br/>GPUStack default; Bedrock optional"]
  secrets["AWS Secrets Manager<br/>fas/development"]
  ecr["Amazon ECR<br/>12 repositories"]
  logs["Amazon CloudWatch Logs"]

  user --> amplify
  user --> route53
  route53 -->|api and websocket| nginx
  route53 -->|ocr| nginx
  nginx --> gateway
  nginx --> websocket
  amplify -->|HTTPS GraphQL| gateway
  amplify -->|WSS subscriptions| websocket

  gateway -->|GraphQL| auth
  gateway -->|GraphQL| geography
  gateway -->|GraphQL| teams
  gateway -->|GraphQL| membership
  gateway -->|GraphQL| competitions
  gateway -->|GraphQL| ingestion
  gateway -->|GraphQL| news
  gateway -->|GraphQL| fascast
  gateway -->|payment callback HTTP| membership

  geography -->|audit outbox HTTP| auth
  teams -->|audit outbox HTTP| auth
  membership -->|audit outbox HTTP| auth
  competitions -->|audit outbox HTTP| auth
  ingestion -->|audit outbox HTTP| auth
  news -->|audit outbox HTTP| auth
  fascast -->|audit outbox HTTP| auth
  geography -->|direct read| teamsdb


  auth --> cognito
  auth --> rds
  geography --> rds
  geography -.-> mongodb
  teams --> rds
  membership --> rds
  membership --> ses
  competitions --> rds
  ingestion --> rds
  news --> rds
  fascast --> rds

  auth --> redis
  geography --> redis
  teams --> redis
  membership --> redis
  competitions --> redis
  ingestion --> redis
  news --> redis
  websocket --> redis

  ingestion --> media
  fascast --> media
  user -->|signed media playback| cloudfront
  cloudfront -->|OAC| media

  media -->|ObjectCreated| scanner
  scanner -->|tag or quarantine| media
  scanner --> avqueue
  avqueue --> ingestion
  ingestion --> mediaconvert
  mediaconvert -->|read MP4 and write HLS| media
  mediaconvert --> events
  events --> mcqueue
  mcqueue --> ingestion
  ingestion --> ocr
  ingestion --> llm
  ingestion -->|gRPC :50051| websocket
  competitions -->|gRPC :50051| websocket

  ecr -.->|image pull during deploy| nginx
  secrets -.->|deploy-time .env| nginx
  eb --> logs
  scanner --> logs
```

### Important topology notes

- Elastic Beanstalk currently runs a **single instance** and has no Application
  or Network Load Balancer. Nginx terminates TLS on the instance and proxies to
  the Gateway (`3000`) and WebSocket service (`3006`).
- Only Gateway and WebSocket publish host ports in
  `docker-compose.deploy.tpl.yml`. The other application services are internal
  containers reached through the Docker network.
- `auth-service` is the source of truth for authorization. The gateway forwards
  the bearer token; application services validate it with the shared
  Cognito/JWKS strategy and check authoritative access snapshots in Redis for
  privileged roles. The WebSocket service independently verifies JWTs against
  Cognito JWKS and also requires the Redis access snapshot.
- Gateway is Apollo Gateway; websocket is a separate GraphQL/graphql-ws server,
  not a federated subgraph. The gateway itself does not validate JWTs.
- Gateway also exposes a payment callback that forwards to membership-service
  over HTTP.
- Audit events are first written to each service's PostgreSQL outbox and then
  delivered by HTTP to auth-service's internal audit endpoint. They do not use
  SQS or EventBridge.
- Redis has several distinct roles: auth access snapshots and permission cache,
  GraphQL subscription Pub/Sub, best-effort domain events, BullMQ jobs, and
  general caches.
- Geography additionally reads `fas_teams` directly through a second TypeORM
  connection. Its MongoDB read model is optional and requires an external
  MongoDB endpoint.
- The two ElastiCache clusters are shown as a logical Redis dependency. The
  active `REDIS_HOST` and `REDIS_TLS` values must be checked in the deployed
  environment; they are not copied into this document.

## 2. Async ingestion, media, and realtime flows

### Document and antivirus processing

```mermaid
flowchart LR
  admin["Admin upload"] --> media[("S3 media bucket")]
  media -->|ObjectCreated event| scanner["Lambda fas-av-scanner<br/>ClamAV"]
  scanner -->|tag CLEAN or INFECTED<br/>quarantine infected object| media
  scanner -->|scan event| avqueue["SQS fas-av-scan-events<br/>+ DLQ"]
  avqueue --> worker["data-ingestion<br/>AvScanEventsWorker"]
  worker -->|reconcile document and assets| db[("PostgreSQL<br/>fas_ingestion")]
  worker --> queue["Redis / BullMQ<br/>ocr-extraction"]
  queue --> ocr["OCR worker<br/>MinerU adapter"]
  ocr --> mineru["MinerU HTTP API<br/>Modal or configured endpoint"]
  mineru --> llm["LLM extraction<br/>GPUStack default; Bedrock optional"]
  llm --> results["Structured extraction result"]
  results --> ingestion["data-ingestion-service"]
  ingestion --> db
  ingestion -->|NotifyDocumentProgress<br/>gRPC| websocket["websocket-service<br/>:50051"]
  websocket --> pubsub["Redis Pub/Sub"]
  pubsub --> subscriptions["GraphQL subscriptions<br/>ingestionDocumentProgress"]
```

The backend advances a document only after the antivirus verdict is `CLEAN`.
`quarantine/` objects are excluded from re-scanning and expire through the S3
lifecycle rule. OCR uses the MinerU HTTP adapter. LLM extraction defaults to an
OpenAI-compatible GPUStack endpoint; Amazon Bedrock is a code-supported
alternative selected with `LLM_PROVIDER=bedrock`. Textract remains only in
legacy IAM/prefix references and is not an active OCR path.

### Protected video transcoding

```mermaid
flowchart LR
  ingestion["data-ingestion-service"] -->|CreateJob / GetJob| mediaconvert["AWS MediaConvert"]
  mediaconvert -->|read source MP4| media[("S3 media bucket")]
  mediaconvert -->|write HLS manifest and segments| media
  mediaconvert -->|job state change| events["EventBridge rule<br/>fas-mediaconvert-job-state-change"]
  events --> queue["SQS fas-mediaconvert-events<br/>+ DLQ"]
  queue --> worker["MediaConvertEventsWorker"]
  worker -->|sync job status| ingestion
  ingestion -->|playback ticket and signed cookies| viewer["Authorized viewer"]
  viewer -->|signed HLS request| cloudfront["CloudFront + OAC"]
  cloudfront -->|private origin access| media
  ingestion -->|NotifyMediaStatus<br/>gRPC| websocket["websocket-service"]
```

The original MP4 is not exposed for playback. CloudFront serves the HLS output
from the private bucket using origin access control and short-lived signatures.

### Realtime notification fan-out

```mermaid
flowchart LR
  ingestion["data-ingestion-service"] -->|NotifyDocumentProgress<br/>NotifyMediaStatus| grpc
  competitions["competitions-service"] -->|NotifyStandingsUpdated| grpc

  subgraph websocket["websocket-service"]
    grpc["gRPC server :50051"]
    pubsub["Redis Pub/Sub adapter"]
    subscriptions["GraphQL subscriptions :3006"]
    grpc --> pubsub
    pubsub --> subscriptions
  end

  redis[("Redis")]
  pubsub -->|publish and subscribe| redis
  client["Browser / admin client"] -->|WSS| subscriptions
```

Redis allows multiple WebSocket instances to fan out events to connected
clients. The WebSocket service publishes gRPC events to the `documentProgress`,
`mediaStatus`, and `standingsUpdated` Pub/Sub channels. Competitions also uses
Redis/BullMQ (`stats-recalc`) for asynchronous standings and statistics
recalculation. data-ingestion uses the `ocr-extraction` BullMQ queue.

Redis Pub/Sub also carries best-effort domain events:

| Channel | Publisher | Consumer | Effect |
|---|---|---|---|
| `fas:events:ingestion.approved` | data-ingestion | teams, competitions | Create approved entities in the owning services |
| `fas:events:ingestion.entity-created` | teams | data-ingestion | Link the created entity to the source document |
| `fas:events:subscription.activated` / `subscription.expired` | membership | auth | Refresh or revoke access state |
| `fas:events:match.finished` / `goal.scored` | competitions | news | Create draft news |

These events are not durable; the producing services remain responsible for
their own state.

## 3. Internal communication matrix

| From | To | Protocol / port | Purpose | Evidence |
|---|---|---|---|---|
| Browser/admin | Nginx on Elastic Beanstalk | HTTPS 443, WSS | GraphQL and subscriptions | `.platform/hooks/postdeploy/35_generate_nginx_config.sh` |
| Gateway | auth, geography, teams, membership, competitions, data-ingestion, news, fascast | HTTP GraphQL | Apollo Federation | `apps/gateway-service/src/config/subgraphs.config.ts` |
| Gateway | membership | HTTP `:3003` | Payment callback | `apps/gateway-service/src/controllers/payment-webhook.controller.ts` |
| Application services | auth | HTTP `/internal/audit/events` | Audit outbox delivery | `libs/shared/src/audit/audit.service.ts` |
| auth | Cognito | AWS SDK | Sign-up, authentication, MFA, user operations | `apps/auth-service/src/infrastructure/adapters/cognito.adapter.ts` |
| membership | SES | AWS SDK | Payment, welcome, and renewal emails | `libs/shared/src/email/email.service.ts` |
| geography | `fas_teams` | PostgreSQL | Direct country-statistics reads | `apps/geography-service/src/app.module.ts` |
| geography | MongoDB | MongoDB wire protocol | Optional country read model | `apps/geography-service/src/infrastructure/config/mongoose.config.ts` |
| Services with persistence | RDS `fas-db` | PostgreSQL 5432 | Service-owned database | service `.env`/data-source configuration |
| data-ingestion | websocket | gRPC `:50051` | Document and media status events | `document-notifier.grpc.adapter.ts`, `media-status-notifier.grpc.adapter.ts` |
| competitions | websocket | gRPC `:50051` | Standings update events | `standings-notifier.grpc.adapter.ts` |
| websocket | Redis | Redis 6379 | Subscription fan-out | `apps/websocket-service/src/pubsub/pubsub.module.ts` |
| data-ingestion | SQS | HTTPS long polling, enabled by env | AV and MediaConvert events | `av-scan-events.worker.ts`, `mediaconvert-events.worker.ts` |
| S3 media bucket | Lambda | S3 event notification | Antivirus scan | `infra/av-lambda/create_lambda.sh` |
| Lambda scanner | SQS AV queue | AWS SDK | Scan result notification | `infra/av-lambda/handler.py` |
| EventBridge | SQS MediaConvert queue | AWS event | Completed/failed transcoding jobs | `infra/media-events/create_mediaconvert_events.sh` |
| data-ingestion | MediaConvert, S3, CloudFront | AWS SDK/HTTPS | Media processing | `transcode.service.ts`, `media.service.ts` |
| data-ingestion | GPUStack or Bedrock | HTTPS/AWS SDK | LLM extraction; GPUStack default, Bedrock when `LLM_PROVIDER=bedrock` | `llm-extractor.factory.ts`, `bedrock-extractor.adapter.ts` |
| data-ingestion | MinerU through `ocr.fas-dev.site` when configured | HTTPS via Nginx | OCR | `mineru.adapter.ts`, `.platform/hooks/postdeploy/35_generate_nginx_config.sh` |
| data-ingestion | Redis / BullMQ | Redis 6379 | `ocr-extraction` queue | `process-document.handler.ts`, `ocr-extraction.worker.ts` |
| competitions | Redis / BullMQ | Redis 6379 | `stats-recalc` queue | `standing.resolver.ts`, `stats-recalc.worker.ts` |
| membership, data-ingestion, teams, competitions, news | Redis Pub/Sub | Redis 6379 | Best-effort domain events | `libs/shared/src/events/event-bus.service.ts` |

## 4. CI/CD and deployment

```mermaid
flowchart LR
  github["GitHub"] -->|CodeConnections| pipeline["CodePipeline<br/>Fas-dev-pipeline"]
  pipeline --> build["CodeBuild<br/>Fas-dev-build - ARM"]
  build -->|read fas/development| secrets["Secrets Manager"]
  build -->|push 10 service images and build cache| ecr["Amazon ECR<br/>12 repositories"]
  build -->|ensure 8 databases| rds["RDS fas-db"]
  build -->|deployment artifact| artifact[("S3 CodePipeline bucket")]
  pipeline -->|deploy Docker Compose bundle| eb["Elastic Beanstalk<br/>Fas-dev-gateway-env"]
  eb -->|pull service images| ecr
  eb -->|environment logs| logs["CloudWatch Logs"]
  eb --> ebBucket[("S3 Elastic Beanstalk bucket")]
  github -->|frontend auto-build| amplify["AWS Amplify<br/>fas-web-client"]
```

CodeBuild converts the `fas/${ENVIRONMENT}` secret JSON into the `.env` used by
the deployment bundle. The current source account only has `fas/development`;
`fas/production` does not exist.

## 5. AWS resources by role

| Area | Current resources | Role |
|---|---|---|
| DNS | Route53 `fas-dev.site` | API, WebSocket, OCR, media platform, SES DKIM records |
| Frontend | Amplify `fas-web-client` | Web application hosting |
| Compute | EB `Fas-dev-gateway` / `Fas-dev-gateway-env`, one `t4g.small` EC2 | Nginx, Gateway + 8 GraphQL subgraphs, WebSocket, gRPC (10 processes) |
| Containers | ECR `fas/*` and `fas-av-scanner` | Backend images and AV scanner image |
| Database | RDS PostgreSQL `fas-db`, 8 databases | Service-owned persistence |
| Cache/pubsub | ElastiCache `fas-redis-dev`, `fas-redis-dev-tls` | Redis clients, BullMQ, subscription fan-out |
| Media | S3 `fas-platform-media-...`, CloudFront `E2337PYTXLLPM5` | Private media storage, AV scanning, protected HLS playback |
| Async media | Lambda `fas-av-scanner`, SQS AV/MediaConvert queues and DLQs, EventBridge rule | Antivirus and transcoding workflows |
| AI/OCR | MinerU/Modal (OCR), GPUStack or Bedrock (extraction), MediaConvert | Document extraction and video processing |
| Identity/email | Cognito `fas-user-pool`, SES identities | Authentication and email |
| Security/config | Secrets Manager `fas/development`, IAM roles/policies | Deployment configuration and resource access |
| Delivery | CodePipeline, CodeBuild, S3 artifact buckets | Backend build and deployment |
| Observability | CloudWatch Logs | EB, CodeBuild, and Lambda logs |

## 6. Discrepancies and verification checklist

These items should be checked before using the diagrams as a production source
of truth:

1. **`platform.fas-dev.site` does not match the only CloudFront distribution in
   this account.** Route53 points it to `d3iqnqt4ls2kky.cloudfront.net`, while
   the account distribution is `E2337PYTXLLPM5`
   (`d28k7ccorihbdw.cloudfront.net`). Confirm whether the CNAME is stale or
   points to a distribution in another account.
2. **Active Redis endpoint is not asserted.** Two ElastiCache resources exist:
   standalone `fas-redis-dev` and TLS replication group `fas-redis-dev-tls`.
   The code supports TLS via `REDIS_TLS`; verify the active EB environment
   values before switching or decommissioning either cluster.
3. **Elastic IPs.** `13.37.1.154` is associated with the EB instance;
   `13.37.96.107` and `35.181.211.143` are unassociated in the source account.
   The EB hook still references the latter allocation ID and must be updated
   when deploying a replica.
4. **Inherited public database access.** RDS is publicly accessible and its
   security group allows PostgreSQL from `0.0.0.0/0`. This is documented as
   current state, not as a recommended production posture.
5. **External dependencies.** Route53 is the authoritative DNS; no Cloudflare
   dependency is confirmed in the backend. Modal is the confirmed external OCR
   compute dependency; GPUStack is the default LLM extraction provider.
   Textract has no active adapter and should be treated as legacy.
6. **Single-instance availability.** The current EB environment has no load
   balancer and no multi-AZ application tier. RDS and Redis are separate
   managed resources, but application availability depends on the single EC2
   instance.
7. **Production secret is absent.** Only `fas/development` exists. A production
   deployment needs its own secret, including the shared
   `INTERNAL_AUDIT_TOKEN`, database configuration, and rotated credentials.

## 7. Updating this document

1. Refresh the read-only AWS inventory outside the repository (the raw JSON
   dumps are deliberately not committed).
2. Compare resource changes with `infra/cloudformation/template.yaml` and
   `AUDIT-code-vs-aws.md`.
3. Verify application connections in `docker-compose.deploy.tpl.yml`,
   `apps/*/.env.example`, and the adapters under `apps/*/src`.
4. Update the Mermaid diagrams and the connection matrix in this file.
5. Do not add secret values, private keys, user data, or raw inventory dumps.
