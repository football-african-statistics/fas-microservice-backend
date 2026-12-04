# Resumen de trabajo: Notificaciones de progreso de ingesta de documentos (gRPC + WebSocket/GraphQL)

> Handoff para Kiro — Estado al 13/08/2026.

## Objetivo
Emitir en tiempo real el progreso del pipeline de ingesta de documentos (MinerU OCR + LLM GPUStack) del `data-ingestion-service` hacia un cliente frontend, vía suscripción GraphQL `ingestionDocumentProgress(documentId)` servida por un nuevo `websocket-service`, comunicados por gRPC. Desplegado bajo el dominio `websocket.fas-dev.site`.

## Arquitectura resultante
```
data-ingestion-service ──(gRPC client)──▶ websocket-service ──(RedisPubSub)──▶ GraphQL subscription
   OcrExtractionWorker                        puerto 50051                 (graphql-ws, puerto 3006)
   (MinerU + LLM)        NotifyDocumentProgress
```

## Contrato gRPC — `apps/proto/ingestion.proto`
- Package `ingestion`, service `DocumentNotification`, RPC `NotifyDocumentProgress(DocumentProgressRequest) → DocumentProgressResponse`.
- `DocumentProgressRequest`: `documentId, documentType, status, message, error, ocrRawText, extractedDataJson`.
- **Ojo:** gRPC no lleva JSON objetos → `extractedData` viaja como string JSON y el websocket-service lo parsea a objeto para GraphQL (scalar JSON de `graphql-type-json`).
- `apps/proto` es una carpeta compartida sin `package.json`; ambos servicios la resuelven en runtime (Docker hace `COPY apps/proto`).

## `websocket-service` (nuevo, puerto 3006 HTTP / 50051 gRPC)
- **Stack:** NestJS 11 + Fastify, ApolloDriver, `graphql-redis-subscriptions` + ioredis, gRPC server vía `@nestjs/microservices` (`Transport.GRPC`).
- `src/main.ts`: arranca app HTTP + microservicio gRPC. Resolución robusta del proto (`resolveProtoPath()` sube por `__dirname` hasta encontrar `proto/ingestion.proto`) — robusto ante distinto layout de build.
- `src/ingestion/ingestion-notification.controller.ts`: handler `@GrpcMethod('DocumentNotification','NotifyDocumentProgress')`, parsea `extractedDataJson`, publica en RedisPubSub bajo `SUBSCRIPTION_EVENTS.documentProgress`. Importa `DocumentProgressResponse` desde la interfaz con alias `@ingestion/...`.
- `src/ingestion/ingestion.resolver.ts`: subscription `ingestionDocumentProgress(documentId: ID!)` con `filter` por `documentId` (un suscriptor de otro doc no recibe nada) + query `health` obligatoria (el schema necesita un root Query).
- `src/pubsub/pubsub.module.ts`: `RedisPubSub` global (token `PUB_SUB`), con `enableOfflineQueue` y TLS si no es local.
- `src/websocket.module.ts`: `subscriptions: { 'graphql-ws': true }`, `autoSchemaFile: true`.
- `src/ingestion/types/ingestion-document-progress.type.ts`: ObjectType con todos los campos del payload.

## `data-ingestion-service` (integración)
- `src/domain/ports/document-notifier.interface.ts`: puerto `DocumentNotifier.notifyProgress(payload)` + tipo `DocumentProgressPayload` + token `DOCUMENT_NOTIFIER`.
- `src/domain/enums/document-progress-status.enum.ts`: `PROCESSING, OCR_SUBMITTED, OCR_COMPLETED, LLM_PROCESSING, READY_FOR_REVIEW, FAILED`.
- `src/infrastructure/adapters/document-notifier.grpc.adapter.ts`: cliente gRPC crudo (grpc-js), URL desde `WEBSOCKET_GRPC_URL` (default `localhost:50051`), traga errores de red con `logger.warn` (no debe romper el pipeline).
- Registrado en `app.module.ts` (`{ provide: DOCUMENT_NOTIFIER, useClass: DocumentNotifierGrpcAdapter }`).
- `src/application/workers/ocr-extraction.worker.ts`: `notifyProgress` en las 6 etapas (PROCESSING, OCR_SUBMITTED, OCR_COMPLETED, LLM_PROCESSING, READY_FOR_REVIEW, FAILED con `error`).
- Deps añadidas: `@grpc/grpc-js`, `@grpc/proto-loader`.

## Infraestructura / Deploy
- `.platform/hooks/postdeploy/35_generate_nginx_config.sh`: añadido `WEBSOCKET_DOMAIN` → `WEBSOCKET_SERVICE_PORT`(3006) al `DOMAIN_MAP` (nginx ya reenvía headers `Upgrade` → wss funciona sin más cambios).
- `Dockerfile` raíz: stage `FROM base AS websocket` (EXPOSE 3006 50051, CMD `node apps/websocket-service/dist/src/main`, copia `apps/proto`).
- `buildspec.yml`: build + push de la imagen websocket.
- `docker-compose.deploy.tpl.yml` y `docker-compose.yml`: servicio `websocket`/`websocket-service` con puertos 3006/50051 y REDIS_HOST apuntando al redis de red.
- `apps/websocket-service/Dockerfile.dev` y `.env`; script raíz `dev:websocket`.

## Decisiones técnicas y bugs clave (importantes para no repetir)
1. **NO registrar `@fastify/websocket`** con el ApolloDriver de Nest: Nest registra su propio handler de `upgrade` sobre el servidor HTTP crudo (`GqlSubscriptionService` en `@nestjs/graphql`); el plugin de fastify competía y cerraba la conexión con código 1005 tras `connection_init`. Se quitó el plugin y la dependencia.
2. **Builder `swc`** (como data-ingestion): el builder `tsc` NO reescribe los alias `paths` de tsconfig en el JS emitido (fallaría en runtime). Nest/swc reescribe `@ingestion/*` → rutas relativas. El `builder: "swc"` va **dentro de `compilerOptions`** en nest-cli.json (no a nivel raíz). Con swc el output queda en `dist/src/main.js` → ajustar `start:prod` y el CMD del Dockerfile.
3. **`tsconfig.tsbuildinfo` stale**: el build incremental emitía un `dist` viejo que moría en silencio; borrar `dist` + `tsconfig.tsbuildinfo` antes de rebuildear.
4. **Alias de import**: usar `@ingestion/*` (tsconfig `paths`), nunca prefijo `src/...` (no resuelve en runtime).
5. Imports solo de tipo (p. ej. `DocumentProgressResponse`) se eliminan del compilado → sin problema de resolución runtime.

## Verificación (E2E, todo verde)
- `pnpm install`, builds de ambos servicios OK (TSC 0 issues + SWC 9/38 archivos).
- Flujo completo: suscriptor `graphql-transport-ws` + 6 llamadas gRPC → **6/6 eventos** recibidos en orden; suscriptor de otro `documentId` recibió **0** (filtro OK); payload incluye `extractedData` como objeto JSON y `error`.
- Arranque verificado: health query `{"data":{"health":"ok"}}`, gRPC en 50051.

## Variables de entorno
- websocket-service: `SOCKET_PORT`(3006), `GRPC_PORT`(50051), `SOCKET_HOST`, `REDIS_HOST`/`REDIS_PORT`/`REDIS_PASSWORD`(+TLS en no-local), `ALLOWED_ORIGINS` (producción).
- data-ingestion-service: `WEBSOCKET_GRPC_URL` (default `localhost:50051`).
- Beanstalk (AWS Secrets Manager `fas/development`): `WEBSOCKET_DOMAIN`, `WEBSOCKET_SERVICE_PORT`.

## Pendientes / recomendaciones para Kiro
- **Commit de los cambios** (aún sin commitear; Working Tree modificado). Archivos: `apps/proto/`, `apps/websocket-service/` (nuevos), más los modificados listados en `git status` (Dockerfile, buildspec, docker-compose*, nginx script, package.json/pnpm-lock, archivos de data-ingestion).
- Lint repo-wide falla pre-existente (ESLint 10 "all files ignored") — afecta a todos los servicios, no es causado por estos cambios.
- El adapter gRPC no está en el `Dockerfile` raíz (solo se construyen gateway/auth/geography/teams/membership/websocket); data-ingestion se despliega por otra vía — verificar que ese despliegue exponga `WEBSOCKET_GRPC_URL` correcta.
- Frontend debe conectar a `wss://websocket.fas-dev.site/graphql` con subprotocolo `graphql-transport-ws` y enviar `connection_init` antes de `subscribe`.
