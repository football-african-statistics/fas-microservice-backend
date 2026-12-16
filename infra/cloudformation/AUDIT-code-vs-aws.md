# Audit: services used by the code vs. CloudFormation template

Cross-check between the inventory of account `456197019264` and the repository
`/home/fabian/Documents/Football African Statistics/Repositories/Backend/fas-microservice-backend`.

## Coverage matrix

| Service (code usage) | In the account | In `template.yaml` | Notes |
|---|---|---|---|
| **S3** — PUT/GET/DELETE/ListObjects/Copy/Tagging, presigned PUT/GET, media bucket | ✅ 3 buckets | ✅ buckets + OAC policy + CORS + lifecycle + Lambda notification | Presigned URLs are runtime behavior; they require valid IAM credentials in the secret. |
| **CloudFront** — distribution, OAC, key group, invalidation (`CreateInvalidation`), signed URLs/cookies, HLS | ✅ 1 distribution | ✅ distribution + OAC + public key + key group + `TrustedKeyGroups` + DNS CNAME | Invalidation is performed by the backend with `CloudFrontFullAccess` (`fas-backend` user, replicated). The **private key** is not in AWS → manual step. |
| **Cognito** — signup/auth/MFA TOTP/forgot password, JWKS, user seeding | ✅ 1 user pool + 1 client | ✅ user pool + client + `custom:role` attribute | See discrepancies below. |
| **SES** — `SendEmail`, sender `noreply@fas-dev.site` | ✅ 2 identities | ✅ 2 `AWS::SES::EmailIdentity` | The email identity was **Failed** in the source; DKIM/verification are regenerated. |
| **MediaConvert** — `CreateJob`/`GetJob`, HLS ABR, watermark from S3 | ✅ `Default` queue + endpoint + role | ✅ IAM role + 2 SQS queues + EventBridge rule | No service-owned resources (no job templates or custom queues). The job uses the default queue. |
| **SQS** — 2 workers (MC and AV events) + DLQs | ✅ 4 queues | ✅ 4 queues with redrive | Correct. |
| **EventBridge** — `aws.mediaconvert` rule | ✅ 1 rule | ✅ rule + SQS target | Correct. |
| **Lambda** — ClamAV in image, `torneo` alias | ✅ function + alias | ✅ function + S3 permission + **`torneo` alias + version** | No Provisioned Concurrency existed in the account (the script mentions it, but it is not applied). |
| **IAM** — roles, app user, ECR/secret permissions | ✅ 6 relevant roles + 2 users | ✅ roles, policies, instance profile, users | Static **access keys** from `.env` are not migrated: create them in the destination. |
| **ECR** — push 10 images + scanner | ✅ 12 repos | ✅ 12 repos + scanner repository policy | Images are exported with `data-export.sh --with-images`. |
| **STS / CodeBuild / EB** — deploy | ✅ | ✅ | Correct. |
| **Secrets Manager** — `fas/${ENVIRONMENT}` dumped to `.env` | ✅ only `fas/development` | ✅ secret with metadata + value via parameter | The code references `fas/production`, which **does not exist in the source account**. |
| **RDS PostgreSQL** — 8 databases | ✅ `fas-db` instance | ✅ instance | The **databases** are not CFN resources → `migration/create-databases.sh`. |
| **EC2 / EIP / Route53** — EIP hook, SG 80/443 | ✅ 3 EIPs, 4 SGs, DNS zone | ✅ VPC, SGs, EIPs, zone + records | The hook has a hardcoded EIP → `migration/fix-eip-hook.sh`. |
| **Textract** — OCR | ✅ IAM permissions only | ✅ inline user policy + `fas-backend` policy | No Textract-owned resources. |
| **Bedrock** — `ConverseCommand`, model `eu.anthropic.claude-haiku-4-5-20251001-v1:0` | ✅ implicit access | ❌ no CFN resource | The model must be **enabled** in the destination account (Bedrock Model access). |
| **ElastiCache** — Redis 7.1 (standalone `fas-redis-dev` and TLS replication group `fas-redis-dev-tls`) | ✅ 2 clusters | ✅ subnet group + SG + both Redis resources | TLS replication group uses `fas-redis-dev-tls`; its cache node is `fas-redis-dev-tls-001`. |
| **SNS** — only defensive parsing of wrapped messages | ❌ no topics | ❌ | Nothing to replicate. |

**Not used** (confirmed in code and inventory): DynamoDB, custom KMS, OpenSearch, Rekognition, Translate, Comprehend, Step Functions, real CloudWatch alarms, CloudTrail, API Gateway, MediaPackage/SPEKE.

## Detected discrepancies and corrective actions

1. **Cognito MFA**: the code implements `AssociateSoftwareToken` / `VerifySoftwareToken` / `SetUserMFAPreference` / `RespondToAuthChallenge(SOFTWARE_TOKEN_MFA)`, but the original pool has `MfaConfiguration: OFF`. The replica is faithful to the source (OFF). If you want the backend to use TOTP in the destination, change `MfaConfiguration` to `ON` and adjust `AllowedFirstAuthFactors`.
2. **Cognito ClientSecret**: the code expects `COGNITO_CLIENT_SECRET` and the original client had a secret. Added `GenerateSecret: true`. Read the value with `describe-user-pool-client` and store it in `fas/development`.
3. **Lambda alias**: the repo uses `:torneo`. Added `AWS::Lambda::Version` + `AWS::Lambda::Alias`.
4. **8 databases**: `buildspec.yml` creates `fas_auth`, `fas_geography`, `fas_teams`, `fas_membership`, `fas_competitions`, `fas_ingestion`, `fas_news`, `fas_fascast`. Run `migration/create-databases.sh`.
5. **EB hook EIP**: `03_associate_eip.config` contains `eipalloc-0d914f4154a2eabbd` / `35.181.211.143`, which will not exist in the destination. Run `migration/fix-eip-hook.sh` with one of the `NewEip1/2/3` outputs, repackage, and upload the bundle.
6. **Static credentials**: the repo's `.env` files contain real access keys (AKIA…), `COGNITO_CLIENT_SECRET`, the CloudFront private PEM key, and payment keys. They are not migrated: rotate/create them in the destination and update `fas/development`. **Do not share the repo without cleaning them**.
7. **Bedrock**: enable the model in the destination account; no IaC is possible.
8. **DNS**: hook comments mention 4 A records (`api/auth/geography/websocket`), but the account only has alias A records for `api` and `websocket` and the `platform` CNAME. There are no `auth`/`geography` records to migrate.
9. **Signing private key**: verified that the project's `fas-key.pem` and `Fas-ireland-key.pem` **do not match** `fas-signing-key`. The correct key is in the repo's `.env` files (`CLOUDFRONT_PRIVATE_KEY`). Copy it securely to the destination secret.

## New files

- `migration/init-databases.sql` — copy of the repository SQL.
- `migration/create-databases.sh` — runs the SQL against the destination RDS.
- `migration/fix-eip-hook.sh` — replaces the source EIP in the EB hook.
- `template.yaml` — `torneo` alias, Lambda version, `GenerateSecret`, new outputs.
