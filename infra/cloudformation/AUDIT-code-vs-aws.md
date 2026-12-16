# Auditoría: servicios usados por el código vs. plantilla CloudFormation

Cruce entre el inventario de la cuenta `456197019264` y el repositorio
`/home/fabian/Documents/Football African Statistics/Repositories/Backend/fas-microservice-backend`.

## Matriz de cobertura

| Servicio (uso en código) | En la cuenta | En `template.yaml` | Notas |
|---|---|---|---|
| **S3** — PUT/GET/DELETE/ListObjects/Copy/Tagging, presigned PUT/GET, bucket de medios | ✅ 3 buckets | ✅ buckets + política OAC + CORS + lifecycle + notificación Lambda | Las presigned URLs son comportamiento en runtime; requieren credenciales IAM válidas en el secreto. |
| **CloudFront** — distribución, OAC, key group, invalidación (`CreateInvalidation`), URLs/cookies firmadas, HLS | ✅ 1 distribución | ✅ distribución + OAC + public key + key group + `TrustedKeyGroups` + CNAME DNS | La invalidación la hace el backend con `CloudFrontFullAccess` (usuario `fas-backend`, replicado). La **clave privada** no está en AWS → paso manual. |
| **Cognito** — signup/auth/MFA TOTP/forgot password, JWKS, seed de usuarios | ✅ 1 user pool + 1 cliente | ✅ user pool + cliente + atributo `custom:role` | Ver discrepancias abajo. |
| **SES** — `SendEmail`, remitente `noreply@fas-dev.site` | ✅ 2 identidades | ✅ 2 `AWS::SES::EmailIdentity` | La identidad email estaba **Failed** en origen; DKIM/verificación se regeneran. |
| **MediaConvert** — `CreateJob`/`GetJob`, HLS ABR, watermark desde S3 | ✅ cola `Default` + endpoint + rol | ✅ rol IAM + 2 colas SQS + regla EventBridge | No hay recursos propios (no hay job templates ni colas custom). El job usa la cola por defecto. |
| **SQS** — 2 workers (eventos MC y AV) + DLQs | ✅ 4 colas | ✅ 4 colas con redrive | Correcto. |
| **EventBridge** — regla `aws.mediaconvert` | ✅ 1 regla | ✅ regla + target SQS | Correcto. |
| **Lambda** — ClamAV en imagen, alias `torneo` | ✅ función + alias | ✅ función + permiso S3 + **alias `torneo` + versión** | No había Provisioned Concurrency en la cuenta (el script la menciona pero no está aplicada). |
| **IAM** — roles, usuario de app, permisos ECR/secretos | ✅ 6 roles relevantes + 2 usuarios | ✅ roles, políticas, instance profile, usuarios | Las **access keys estáticas** de los `.env` no se migran: hay que crearlas en destino. |
| **ECR** — push de 9 imágenes + scanner | ✅ 11 repos | ✅ 11 repos + política del repo del scanner | Las imágenes se exportan con `data-export.sh --with-images`. |
| **STS / CodeBuild / EB** — deploy | ✅ | ✅ | Correcto. |
| **Secrets Manager** — `fas/${ENVIRONMENT}` volcado a `.env` | ✅ solo `fas/development` | ✅ secreto con metadatos + valor por parámetro | El código referencia `fas/production`, que **no existe en la cuenta origen**. |
| **RDS PostgreSQL** — 7 bases | ✅ instancia `fas-db` | ✅ instancia | Las **bases** no son recursos CFN → `migration/create-databases.sh`. |
| **EC2 / EIP / Route53** — hook de EIP, SG 80/443 | ✅ 3 EIP, 4 SG, zona DNS | ✅ VPC, SG, EIPs, zona + registros | El hook tiene una EIP hardcodeada → `migration/fix-eip-hook.sh`. |
| **Textract** — OCR | ✅ solo permisos IAM | ✅ política inline del usuario + de `fas-backend` | No hay recursos Textract propios. |
| **Bedrock** — `ConverseCommand`, modelo `eu.anthropic.claude-haiku-4-5-20251001-v1:0` | ✅ acceso implícito | ❌ no hay recurso CFN | Hay que **habilitar el modelo** en la cuenta destino (Bedrock Model access). |
| **SNS** — solo parseo defensivo de mensajes envueltos | ❌ sin tópicos | ❌ | No hay nada que replicar. |

**No usados** (confirmado en código e inventario): DynamoDB, KMS propio, OpenSearch, Rekognition, Translate, Comprehend, Step Functions, CloudWatch alarms reales, CloudTrail, API Gateway, ElastiCache (Redis es local), MediaPackage/SPEKE.

## Discrepancias detectadas y acciones correctoras

1. **Cognito MFA**: el código implementa `AssociateSoftwareToken` / `VerifySoftwareToken` / `SetUserMFAPreference` / `RespondToAuthChallenge(SOFTWARE_TOKEN_MFA)`, pero el pool original tiene `MfaConfiguration: OFF`. La réplica es fiel al origen (OFF). Si quieres que el backend use TOTP en destino, cambia `MfaConfiguration` a `ON` y ajusta `AllowedFirstAuthFactors`.
2. **Cognito ClientSecret**: el código espera `COGNITO_CLIENT_SECRET` y el cliente original tenía secreto. Añadido `GenerateSecret: true`. Hay que leer el valor con `describe-user-pool-client` y guardarlo en `fas/development`.
3. **Alias de Lambda**: el repo usa `:torneo`. Añadido `AWS::Lambda::Version` + `AWS::Lambda::Alias`.
4. **7 bases de datos**: `buildspec.yml` crea `fas_auth`, `fas_geography`, `fas_teams`, `fas_membership`, `fas_competitions`, `fas_ingestion`, `fas_news`. Ejecutar `migration/create-databases.sh`.
5. **EIP del hook EB**: `03_associate_eip.config` lleva `eipalloc-0d914f4154a2eabbd` / `35.181.211.143`, que no existirá en destino. Ejecutar `migration/fix-eip-hook.sh` con uno de los outputs `NewEip1/2/3`, reempaquetar y subir el bundle.
6. **Credenciales estáticas**: los `.env` del repo contienen access keys reales (AKIA…), `COGNITO_CLIENT_SECRET`, la clave privada PEM de CloudFront y claves de pago. No se migran: hay que rotarlas/crearlas en destino y actualizar `fas/development`. **No compartas el repo sin limpiarlas**.
7. **Bedrock**: habilitar el modelo en la cuenta destino; no hay IaC posible.
8. **DNS**: los comentarios del hook mencionan 4 registros A (`api/auth/geography/websocket`), pero en la cuenta solo existen alias A de `api` y `websocket` y el CNAME de `platform`. No hay registros `auth`/`geography` que migrar.
9. **Clave privada de firma**: comprobado que `fas-key.pem` y `Fas-ireland-key.pem` del proyecto **no coinciden** con `fas-signing-key`. La clave correcta está en los `.env` del repo (variable `CLOUDFRONT_PRIVATE_KEY`). Cópiala de forma segura al secreto destino.

## Archivos nuevos

- `migration/init-databases.sql` — copia del SQL del repo.
- `migration/create-databases.sh` — ejecuta el SQL contra el RDS destino.
- `migration/fix-eip-hook.sh` — sustituye la EIP origen en el hook de EB.
- `template.yaml` — alias `torneo`, versión de Lambda, `GenerateSecret`, outputs nuevos.
