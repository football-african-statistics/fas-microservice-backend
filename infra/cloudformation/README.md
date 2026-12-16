# IaC backup and replica — AWS account `456197019264`

**Read-only** inventory of the source account and generation of a CloudFormation
template to replicate the structure in **another account**. Main region: `eu-west-3`.

> Inventory date: 2026-11-29. The account is active (root via CLI,
> `arn:aws:iam::456197019264:root`). **Recommendation**: stop using root in the
> CLI; create a user/role with read permissions and use a dedicated profile.

---

## 1. What is in the account (actual inventory)

| Service | Resources found |
|---|---|
| **Organizations** | `o-ben3wxbbcp` (root: this account, SCP enabled) |
| **Network** | Default VPC `172.31.0.0/16`, 3 `/20` subnets, IGW, route table, NACL, 4 security groups, 3 EIPs |
| **EC2 / EB** | 1 `t4g.small` instance (ARM64), launch template, ASG 1/1/1, Elastic Beanstalk app `Fas-dev-gateway` + env `Fas-dev-gateway-env` (Docker, AL2023) |
| **RDS** | `fas-db` PostgreSQL `16.15`, `db.t4g.micro`, 20 GB gp3, `fas_dev` user, public, 1-day backup |
| **S3** | 3 buckets: CodePipeline artifacts, EB artifacts, media (`fas-platform-media-…`) |
| **Lambda** | `fas-av-scanner` (ECR image, 3008 MB, 300 s), permission invoked by S3 |
| **ECR** | 12 repositories (11 `fas/*` repositories, including `fas/fascast`, and `fas-av-scanner`) |
| **SQS** | 4 queues (2 main + 2 DLQ, `maxReceiveCount=5`) |
| **EventBridge** | rule `fas-mediaconvert-job-state-change` → SQS queue |
| **Secrets Manager** | `fas/development` (metadata replicated; value not exported) |
| **Cognito** | User pool `fas-user-pool` (`eu-west-3_R5r6Xc4nH`), 1 app client `fas-backend-client`, custom attribute `custom:role`, 1 user |
| **CloudFront** | Signed distribution (OAC + key group + public key), S3 origin, `PriceClass_100` |
| **Route53** | `fas-dev.site` zone with 9 records (API, websocket, platform, DKIM, ACM validation) |
| **CloudWatch Logs** | 11 log groups (EB 7 days, CodeBuild/Lambda no expiration) |
| **IAM** | 2 users, ~28 roles (mostly AWSServiceRole), 6 relevant roles, 1 instance profile, 4 custom policies |
| **DevOps** | CodeBuild `Fas-dev-build` (ARM), CodePipeline `Fas-dev-pipeline` (CodeConnections → CodeBuild → EB), Amplify `fas-web-client` |
| **Cost** | ~0.08 USD in the last month (dev environment) |

Full details in the source-only inventory folders `raw/` and `deep/` (JSON from
every `describe`/`list` call). Those dumps are not versioned in this repository
because they can contain user/account data; keep them only in the local backup
folder.

---

## 2. Generated files

| File | Description |
|---|---|
| `inventory.sh` *(source backup only)* | Broad inventory (92 commands, read-only) → `raw/` |
| `deep-inventory.sh`, `deep2.sh` *(source backup only)* | Detailed configuration of each resource → `deep/` |
| `sweep.sh`, `sweep2.sh`, `cognito-inventory.sh` *(source backup only)* | Completeness sweep and Cognito → `sweep/` and `cognito/` |
| `summary.sh` *(source backup only)* | Human-readable inventory summary |
| `AUDIT-code-vs-aws.md` | Cross-check between backend code and AWS resources (used vs. replicated services) |
| `migration/` | SQL for the 8 databases and scripts for the EB hook EIP |
| `template.yaml` | **CloudFormation template** with all the resources above |
| `ARCHITECTURE.md` | Mermaid diagrams for runtime topology, async flows, CI/CD, and connection verification |
| `params.json` | Deployment parameters (fill in secrets and unique names) |
| `deploy.sh` | Safe deployment to the destination account (verifies it is not the source account) |
| `data-export.sh` | Data export (S3, optional RDS snapshot, and ECR images) |

---

## 3. Important limitations (read before deploying)

CloudFormation **cannot copy every value as-is**. Some values are deliberately
parameterized or omitted:

1. **Secrets and passwords**: `DbMasterPassword` and `ApplicationSecretString` are
   `NoEcho` parameters. The original value **has not been read or stored**. The
   secret's existing **properties** are replicated: `Name`, `Description`,
   encryption with an AWS-managed key (no custom KMS), no tags, no resource policy,
   and no rotation. `SecretString`, `VersionIdsToStages`
   (AWSCURRENT/AWSPREVIOUS), and the random ARN suffix (`-zs7Abj`) are not copied;
   the suffix is regenerated in the destination account.
2. **Cognito**: the user pool is replicated (email verification, email login,
   MFA OFF, password policy, `custom:role` attribute), along with the app client
   auth flows, refresh token validity (30), revocation, and
   `AuthSessionValidity=3`. Users, passwords, and the app client `ClientSecret`
   are not migrated (read it with `describe-user-pool-client` after deployment if
   needed). The source has no Cognito domain.
3. **Data**: CloudFormation does not include S3 objects, PostgreSQL rows, or ECR
   images. Use `data-export.sh` to export them. EIPs receive **new IPs**.
4. **Global names**: buckets include the account ID. Change them in `params.json`
   if they already exist in the destination account.
5. **VPC**: a new VPC is created with the same CIDR. If the destination account
   already has its default VPC with `172.31.0.0/16`, change `VpcCidr`.
6. **AMI and EB platform**: `ami-0b5e7b98022541c93` and the original Docker
   platform are no longer available; platform `v4.14.4` is used. Adjust if needed.
7. **Elastic Beanstalk**: the initial version is created from
   `ApplicationSourceBucket/ApplicationSourceKey` (`fas-gateway.zip`). Upload it
   first, or let the pipeline deploy a new version. The original `user-data`
   contained an expired presigned URL; it is not replicated (EB generates a new one).
8. **Lambda**: the image must exist in ECR before creating the function. Push
   `fas-av-scanner:latest` to the destination registry first.
9. **CodeConnections / Amplify**: the GitHub connection and OAuth token are
   account-specific and must be recreated. `CreateAmplifyApp` is set to `false`.
10. **Route53**: ACM validation and SES DKIM records are account-specific; they
    must be replaced in the destination account after creating the
    certificates/identities. Domain delegation (NS) is manual at the registrar.
11. **Organizations, service-linked roles, directory users, backups, budgets**:
    not replicated (they belong to account management, not IaC).
12. **Inherited security**: `fas-db-sg` and `FasGeneralSg` expose PostgreSQL to
    `0.0.0.0/0`, RDS is publicly accessible, and EB allows SSH from any IP. They
    are replicated faithfully, but should be hardened in production.

---

## 4. Completeness sweep (reviewed services)

In addition to the initial inventory, all remaining services were reviewed
(`sweep.sh`, `sweep2.sh`, `cognito-inventory.sh`; results in `sweep/`, `cognito/`):

| Service | Result |
|---|---|
| **CDN (CloudFront)** | Distribution, OAC, public key, key group, bucket policy, and `platform` CNAME replicated. Uses the managed `Managed-CachingOptimized` cache policy (`658327ea…`). No functions, field-level encryption, response-headers policies, or continuous deployment. The two `UseOriginCacheControlHeaders*` policies listed by the API are inherited managed policies **without an ID**: they cannot be created or referenced. CloudFront WAF: empty. |
| **MediaConvert** | No service-owned resources to create: only the `https://mediaconvert.eu-west-3.amazonaws.com` endpoint and the `Default` queue (`SYSTEM`, `ON_DEMAND`, 100 concurrent jobs). No job templates or custom queues. The `fas-mediaconvert-role` role, SQS event queues, and EventBridge rule are replicated. |
| **SES** | 2 identities: `fas-dev.site` (verified) and `noreply@fas-dev.site` (verification failed). DKIM active with 3 tokens (the CNAMEs are already in the template, but tokens are regenerated in the destination). No templates, configuration sets, or receipt rules. |
| **Advanced S3** | CORS and `s3:ObjectCreated:*` notification → `fas-av-scanner` Lambda added. No website, replication, object lock, logging, or accelerate. No active versioning. |
| **Advanced Route53** | No health checks or traffic policies. Resolver only has the auto-defined rule (not configurable). |
| **ASG** | No scaling policies, scheduled actions, or lifecycle hooks. Notifications point to an SNS topic in **another account** (`264972681023`): not replicable. |
| **Advanced RDS** | No manual snapshots or event subscriptions. The parameter group is the default (`default.postgres16`), with no custom values. |
| **ECR** | 12 repositories: the 11 `fas/*` repositories (including `fas/fascast`) and `fas-av-scanner` with its Lambda policy. The rest have no policies or lifecycle policies. |
| **Amplify** | Added the `release/development` branch (PRODUCTION, autobuild) and the `fas-dev.site` domain association. |
| **ACM** | No certificates in `eu-west-3` or `us-east-1`; the DNS validation CNAME is historical. |
| **ElastiCache** | Replicates the two Redis 7.1 resources: standalone `fas-redis-dev` (`CacheCluster`) without encryption, and `fas-redis-dev-tls` (`ReplicationGroup` with cache node `fas-redis-dev-tls-001`) with encryption in transit and at rest. Also replicates the subnet group and the security group that only accepts 6379 from the EB security group. |
| **Confirmed empty** | DynamoDB, Step Functions, ECS, EKS, MQ, regional WAF, API Gateway, SNS topics, Redshift, EFS, FSx, OpenSearch, Batch, Glue, Athena, Backup, GuardDuty, CloudTrail, Directory, WorkSpaces, Transfer, CloudWatch dashboards/alarms/metric filters. |

The template passes `cfn-lint` and `aws cloudformation validate-template` (via S3,
because it exceeds 51 KB). Only the `W1011` warning remains (use dynamic references
for secrets), which is intentional: the secret is being created in the same
template.

---

## 5. How to deploy to the destination account

```bash
# 1) Configure a profile for the destination account
aws configure --profile fas-destination

# 2) Fill in params.json (secrets, bucket names, ConnectionArn, etc.)

# 3) Upload required artifacts
aws s3 cp fas-gateway.zip s3://<destination-codepipeline-bucket>/fas-gateway.zip --profile fas-destination
#    and push the fas-av-scanner:latest image to the destination ECR

# 4) Validate and deploy
#    Because the template exceeds 51,200 bytes, pass a destination bucket for
#    CloudFormation validation/artifacts (default S3 encryption is recommended;
#    if the bucket policy requires aws:kms, enable default KMS encryption on it).
bash deploy.sh fas-destination fas-dev-replica eu-west-3 <destination-codepipeline-bucket>
```

The script checks that the profile does **not** point to the source account,
validates the template (uploading it to the supplied bucket when it exceeds the
51,200-byte inline limit), deploys the stack, and shows outputs (VPC, RDS
endpoint, EB CNAME, CloudFront domain, etc.), including `SigningKeyNextStep`,
which reminds you to copy the signing **private key** to the `fas/development`
secret.

### Post-deployment verification

```bash
aws cloudformation describe-stacks --stack-name fas-dev-replica --profile fas-destination \
  --query 'Stacks[0].StackStatus'
aws cloudformation list-stack-resources --stack-name fas-dev-replica --profile fas-destination \
  --query 'StackResourceSummaries[].[LogicalResourceId,ResourceStatus]' --output table
```

---

## 6. Recommended data import order

1. S3: `aws s3 sync data/s3/<bucket> s3://<destination-bucket>`
2. RDS: share `fas-db-migration-snapshot` and restore it on the destination instance.
3. ECR: `docker load` + `docker tag` + `docker push` to the destination registry.
4. Secrets Manager: create/update `fas/development` with the real value in the
   destination account. It must include `INTERNAL_AUDIT_TOKEN` (the same value in
   all backend services) and the rest of the `fas/development` variables. The shared
   audit token is not copied from the source account in this template: generate a
   new one and use it in `ApplicationSecretString`.
5. **Signing private key**: securely copy the private key that accompanies the
   `fas-signing-key` public key (it is in the backend configuration, not in AWS) to
   the `fas/development` secret or to the environment variable used by the signer.
   Without this step, signed media URLs return `403`, even if the OAC, key group,
   and bucket policy are correct. The stack exposes the `SigningKeyNextStep` output
   as a reminder.
6. Run `migration/create-databases.sh <rds-host>` to create the 8 databases expected
   by `buildspec.yml` (including `fas_fascast`).
7. Run `migration/fix-eip-hook.sh <backend-repo> <new-EIP>` and repackage
   `fas-gateway.zip` (the repository hook has the original EIP hardcoded).
8. Enable the Bedrock model `eu.anthropic.claude-haiku-4-5-20251001-v1:0` in the
   destination account and read the Cognito `ClientSecret` to store it in the secret.
9. Route53: update DNS records with the actual generated endpoints (including the
   DKIM CNAMEs, which change when SES identities are recreated).

Full details are in `AUDIT-code-vs-aws.md`. For a visual view of the deployed
resources and their connections, see `ARCHITECTURE.md` (Mermaid diagrams).
