# Backup y réplica IaC — cuenta AWS `456197019264`

Inventario en **solo lectura** de la cuenta origen y generación de una plantilla de
CloudFormation para replicar la estructura en **otra cuenta**. Región principal: `eu-west-3`.

> Fecha del inventario: 2026-11-29. La cuenta está activa (root vía CLI,
> `arn:aws:iam::456197019264:root`). **Recomendación**: deja de usar root en el CLI;
> crea un usuario/role con permisos de lectura y usa un profile dedicado.

---

## 1. Qué hay en la cuenta (inventario real)

| Servicio | Recursos encontrados |
|---|---|
| **Organizaciones** | `o-ben3wxbbcp` (root: esta cuenta, SCP habilitado) |
| **Red** | VPC `172.31.0.0/16` (default), 3 subnets `/20`, IGW, route table, NACL, 4 security groups, 3 EIP |
| **EC2 / EB** | 1 instancia `t4g.small` (ARM64), launch template, ASG 1/1/1, Elastic Beanstalk app `Fas-dev-gateway` + env `Fas-dev-gateway-env` (Docker, AL2023) |
| **RDS** | `fas-db` PostgreSQL `16.15`, `db.t4g.micro`, 20 GB gp3, usuario `fas_dev`, público, backup 1 día |
| **S3** | 3 buckets: artefactos CodePipeline, artefactos EB, medios (`fas-platform-media-…`) |
| **Lambda** | `fas-av-scanner` (imagen ECR, 3008 MB, 300 s), permiso invocado por S3 |
| **ECR** | 11 repositorios (`fas/*` y `fas-av-scanner`) |
| **SQS** | 4 colas (2 principales + 2 DLQ, `maxReceiveCount=5`) |
| **EventBridge** | regla `fas-mediaconvert-job-state-change` → cola SQS |
| **Secrets Manager** | `fas/development` (metadatos replicados; valor no exportado) |
| **Cognito** | User pool `fas-user-pool` (`eu-west-3_R5r6Xc4nH`), 1 app client `fas-backend-client`, atributo custom `custom:role`, 1 usuario |
| **CloudFront** | distribución firmada (OAC + key group + public key), origen S3, `PriceClass_100` |
| **Route53** | zona `fas-dev.site` con 9 registros (API, websocket, plataforma, DKIM, validación ACM) |
| **CloudWatch Logs** | 11 grupos (EB 7 días, CodeBuild/Lambda sin expiración) |
| **IAM** | 2 usuarios, ~28 roles (la mayoría AWSServiceRole), 6 roles relevantes, 1 instance profile, 4 políticas custom |
| **DevOps** | CodeBuild `Fas-dev-build` (ARM), CodePipeline `Fas-dev-pipeline` (CodeConnections → CodeBuild → EB), Amplify `fas-web-client` |
| **Coste** | ~0.08 USD en el último mes (entorno dev) |

Detalle completo en `raw/` y `deep/` (JSON de todas las llamadas `describe`/`list`).

---

## 2. Archivos generados

| Archivo | Descripción |
|---|---|
| `inventory.sh` | Inventario amplio (92 comandos, solo lectura) → `raw/` |
| `deep-inventory.sh`, `deep2.sh` | Configuración detallada de cada recurso → `deep/` |
| `sweep.sh`, `sweep2.sh`, `cognito-inventory.sh` | Barrida de completitud y Cognito → `sweep/` y `cognito/` |
| `AUDIT-code-vs-aws.md` | Cruce entre el código del backend y los recursos AWS (servicios usados vs. replicados) |
| `migration/` | SQL de las 7 bases y scripts para la EIP del hook de EB |
| `summary.sh` | Resumen legible del inventario |
| `template.yaml` | **Plantilla CloudFormation** con todos los recursos anteriores |
| `params.json` | Parámetros de despliegue (rellenar secretos y nombres únicos) |
| `deploy.sh` | Despliegue seguro en la cuenta destino (verifica que no sea la origen) |
| `data-export.sh` | Exportación de datos (S3, opcional snapshot RDS e imágenes ECR) |

---

## 3. Limitaciones importantes (leer antes de desplegar)

CloudFormation **no puede copiar todos los valores tal cual**. Se han parametrizado o
omitido deliberadamente:

1. **Secretos y contraseñas**: `DbMasterPassword` y `ApplicationSecretString` son
   parámetros `NoEcho`. El valor original **no se ha leído ni guardado**.
   Sí se replican las **propiedades** que existen en el secreto: `Name`, `Description`,
   cifrado con clave AWS-managed (sin KMS propio), sin tags, sin política de recursos
   y sin rotación. No se copian `SecretString`, los `VersionIdsToStages`
   (AWSCURRENT/AWSPREVIOUS) ni el sufijo aleatorio del ARN (`-zs7Abj`), que se
   regenera en la cuenta destino.
2. **Cognito**: se replica el user pool (verificación por email, login por email,
   MFA OFF, política de password, atributo `custom:role`) y el app client con sus
   auth flows, validez de refresh token (30), revocación y `AuthSessionValidity=3`.
   No se migran usuarios, contraseñas ni el `ClientSecret` del app client (hay que
   leerlo con `describe-user-pool-client` tras el despliegue si se necesita).
   El origen no tiene domain de Cognito.
3. **Datos**: CloudFormation no incluye objetos S3, filas de PostgreSQL ni imágenes ECR.
   Usa `data-export.sh` para exportarlos. Las EIP se asignan con **IPs nuevas**.
4. **Nombres globales**: los buckets llevan el account ID. Cámbialos en `params.json`
   si ya existen en la cuenta destino.
5. **VPC**: se crea una VPC nueva con el mismo CIDR. Si la cuenta destino ya tiene su
   VPC default con `172.31.0.0/16`, cambia `VpcCidr`.
6. **AMI y plataforma EB**: `ami-0b5e7b98022541c93` y la plataforma Docker original
   ya no están disponibles; se usa la plataforma `v4.14.4`. Ajusta si hace falta.
7. **Elastic Beanstalk**: se crea versión inicial desde
   `ApplicationSourceBucket/ApplicationSourceKey` (`fas-gateway.zip`). Súbela antes o
   deja que el pipeline despliegue una versión nueva. El `user-data` original contenía
   una URL prefirmada caducada; no se replica (EB genera uno nuevo).
8. **Lambda**: la imagen debe existir en ECR antes de crear la función.
   Sube `fas-av-scanner:latest` al registro destino primero.
9. **CodeConnections / Amplify**: la conexión a GitHub y el OAuth token son
   específicos de cuenta; hay que recrearlos. `CreateAmplifyApp` viene en `false`.
10. **Route53**: los registros de validación ACM y DKIM de SES son específicos de
    cuenta; en la destino habrá que reemplazarlos tras crear los certificados/identidades.
    La delegación del dominio (NS) es manual en el registrador.
11. **Organizaciones, service-linked roles, usuarios del directorio, backups,
    presupuestos**: no se replican (pertenecen a la gestión de la cuenta, no a IaC).
12. **Seguridad heredada**: `fas-db-sg` y `FasGeneralSg` exponen PostgreSQL `0.0.0.0/0`,
    RDS es públicamente accesible y EB permite SSH desde cualquier IP. Se replican
    fielmente, pero conviene endurecerlos en producción.

---

## 4. Barrida de completitud (servicios revisados)

Además del inventario inicial se recorrieron todos los servicios restantes
(`sweep.sh`, `sweep2.sh`, `cognito-inventory.sh`; resultados en `sweep/`, `cognito/`):

| Servicio | Resultado |
|---|---|
| **CDN (CloudFront)** | Distribución, OAC, public key, key group, política del bucket y CNAME `platform` replicados. Usa la cache policy gestionada `Managed-CachingOptimized` (`658327ea…`). No hay functions, field-level encryption, response-headers policies ni continuous deployment. Las dos políticas `UseOriginCacheControlHeaders*` que lista la API son gestionadas heredadas **sin ID**: no se pueden crear ni referenciar. WAF de CloudFront: vacío. |
| **MediaConvert** | Sin recursos propios que crear: solo el endpoint `https://mediaconvert.eu-west-3.amazonaws.com` y la cola `Default` (`SYSTEM`, `ON_DEMAND`, 100 trabajos concurrentes). No hay job templates ni colas custom. Sí se replican el rol `fas-mediaconvert-role`, las colas SQS de eventos y la regla de EventBridge. |
| **SES** | 2 identidades: `fas-dev.site` (verificada) y `noreply@fas-dev.site` (verificación fallida). DKIM activo con 3 tokens (los CNAME ya están en la plantilla, pero los tokens se regeneran en destino). Sin templates, configuration sets ni receipt rules. |
| **S3 avanzado** | Añadidos CORS y notificación `s3:ObjectCreated:*` → Lambda `fas-av-scanner`. Sin website, replication, object lock, logging ni accelerate. Sin versionado activo. |
| **Route53 avanzado** | Sin health checks ni traffic policies. Resolver solo tiene la regla autodefined (no configurable). |
| **ASG** | Sin scaling policies, scheduled actions ni lifecycle hooks. Las notificaciones apuntan a un topic SNS de **otra cuenta** (`264972681023`): no replicable. |
| **RDS avanzado** | Sin snapshots manuales ni suscripciones a eventos. El parameter group es el default (`default.postgres16`), sin valores custom. |
| **ECR** | 12 repositorios: los 11 `fas/*` (incluido `fas/fascast`) y `fas-av-scanner` con su política para Lambda. El resto no tiene políticas ni lifecycle policies. |
| **Amplify** | Añadidas la rama `release/development` (PRODUCTION, autobuild) y la asociación de dominio `fas-dev.site`. |
| **ACM** | No hay certificados en `eu-west-3` ni `us-east-1`; el CNAME de validación en DNS es histórico. |
| **ElastiCache** | Se replican los dos clústeres Redis 7.1 (`fas-redis-dev` sin cifrado y `fas-redis-dev-tls` con cifrado en tránsito y reposo), su subnet group y el security group que solo acepta 6379 desde el SG de EB. |
| **Vacíos confirmados** | DynamoDB, Step Functions, ECS, EKS, MQ, WAF regional, API Gateway, SNS topics, Redshift, EFS, FSx, OpenSearch, Batch, Glue, Athena, Backup, GuardDuty, CloudTrail, Directorio, WorkSpaces, Transfer, CloudWatch dashboards/alarmas/metric filters. |

La plantilla pasa `cfn-lint` y `aws cloudformation validate-template` (vía S3,
por superar 51 KB). Queda únicamente el aviso `W1011` (usa dynamic references para
secretos), que es intencionado: el secreto se está creando en la misma plantilla.

---

## 5. Cómo desplegar en la cuenta destino

```bash
# 1) Configura un profile para la cuenta destino
aws configure --profile fas-destino

# 2) Rellena params.json (secretos, nombres de bucket, ConnectionArn, etc.)

# 3) Sube artefactos necesarios
aws s3 cp fas-gateway.zip s3://<codepipeline-bucket-destino>/fas-gateway.zip --profile fas-destino
#    y sube la imagen fas-av-scanner:latest al ECR destino

# 4) Despliega
bash deploy.sh fas-destino fas-dev-replica eu-west-3
```

El script valida la plantilla, comprueba que el profile **no** apunta a la cuenta
origen y muestra los outputs (VPC, endpoint RDS, CNAME de EB, dominio CloudFront, etc.),
incluido `SigningKeyNextStep`, que recuerda copiar la **clave privada** de firma al
secreto `fas/development`.

### Verificación posterior

```bash
aws cloudformation describe-stacks --stack-name fas-dev-replica --profile fas-destino \
  --query 'Stacks[0].StackStatus'
aws cloudformation list-stack-resources --stack-name fas-dev-replica --profile fas-destino \
  --query 'StackResourceSummaries[].[LogicalResourceId,ResourceStatus]' --output table
```

---

## 6. Orden recomendado de importación de datos

1. S3: `aws s3 sync data/s3/<bucket> s3://<bucket-destino>`
2. RDS: compartir `fas-db-migration-snapshot` y restaurarlo en la instancia destino.
3. ECR: `docker load` + `docker tag` + `docker push` al registro destino.
4. Secrets Manager: crear/actualizar `fas/development` con el valor real en la cuenta destino. Debe incluir `INTERNAL_AUDIT_TOKEN` (mismo valor en todos los servicios backend) y el resto de variables de `fas/development`. El token compartido de auditoría no se copia de la cuenta origen en esta plantilla: se genera uno nuevo y se usa en `ApplicationSecretString`.
5. **Clave privada de firma**: copiar de forma segura la clave privada que acompaña a la
   clave pública `fas-signing-key` (está en la configuración del backend, no en AWS) al
   secreto `fas/development` o a la variable de entorno que use el firmador. Sin este
   paso las URLs firmadas de medios devuelven `403`, aunque el OAC, la key group y la
   política del bucket estén correctos. El stack expone el output `SigningKeyNextStep`
   como recordatorio.
6. Ejecutar `migration/create-databases.sh <rds-host>` para crear las 7 bases que
   espera `buildspec.yml`.
7. Ejecutar `migration/fix-eip-hook.sh <repo-backend> <nueva-EIP>` y reempaquetar
   `fas-gateway.zip` (el hook del repo tiene hardcodeada la EIP original).
8. Habilitar el modelo de Bedrock `eu.anthropic.claude-haiku-4-5-20251001-v1:0` en la
   cuenta destino y leer el `ClientSecret` de Cognito para guardarlo en el secreto.
9. Route53: actualizar los registros DNS con los endpoints reales generados (incluidos
   los CNAME de DKIM, que cambian al recrear las identidades SES).

El detalle completo está en `AUDIT-code-vs-aws.md`.
