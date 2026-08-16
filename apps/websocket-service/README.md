# WebSocket Service

Microservicio de notificaciones en tiempo real para el pipeline de ingesta de documentos (OCR + LLM).

## Funcionalidades

- Suscripción GraphQL `ingestionDocumentProgress(documentId)` para seguir el avance del procesamiento de un documento.
- Servidor gRPC `ingestion.DocumentNotification.NotifyDocumentProgress` que recibe los eventos de progreso desde `data-ingestion-service`.
- Fan-out distribuido con `graphql-redis-subscriptions` (Redis Pub/Sub), escalable a múltiples instancias.

## Estados de progreso

`PROCESSING` → `OCR_SUBMITTED` → `OCR_COMPLETED` → `LLM_PROCESSING` → `READY_FOR_REVIEW` / `FAILED`

## Puertos

- HTTP/GraphQL (WebSocket): `3006`
- gRPC: `50051`

## Ejecución

```bash
pnpm dev:websocket
```

## Ejemplo de suscripción

```graphql
subscription {
  ingestionDocumentProgress(documentId: "uuid-del-documento") {
    documentId
    documentType
    status
    message
    error
    ocrRawText
    extractedData
    updatedAt
  }
}
```

## Configuración

```env
SOCKET_HOST=0.0.0.0
SOCKET_PORT=3006
GRPC_PORT=50051
REDIS_HOST=localhost
REDIS_PORT=6379
ALLOWED_ORIGINS=*
```

## Nota

El proto compartido vive en `apps/proto/ingestion.proto`. Tanto este servicio (servidor gRPC) como `data-ingestion-service` (cliente gRPC) lo referencian en runtime.
