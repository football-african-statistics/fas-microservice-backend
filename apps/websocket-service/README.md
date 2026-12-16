# WebSocket Service

Real-time notification microservice for the document ingestion pipeline (OCR + LLM).

## Features

- GraphQL subscription `ingestionDocumentProgress(documentId)` for tracking the
  processing progress of a document.
- gRPC server `ingestion.DocumentNotification.NotifyDocumentProgress` that receives
  progress events from `data-ingestion-service`.
- Distributed fan-out with `graphql-redis-subscriptions` (Redis Pub/Sub), scalable to
  multiple instances.

## Progress states

`PROCESSING` → `OCR_SUBMITTED` → `OCR_COMPLETED` → `LLM_PROCESSING` → `READY_FOR_REVIEW` / `FAILED`

## Ports

- HTTP/GraphQL (WebSocket): `3006`
- gRPC: `50051`

## Running

```bash
pnpm dev:websocket
```

## Subscription example

```graphql
subscription {
  ingestionDocumentProgress(documentId: "document-uuid") {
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

## Configuration

```env
SOCKET_HOST=0.0.0.0
SOCKET_PORT=3006
GRPC_PORT=50051
REDIS_HOST=localhost
REDIS_PORT=6379
ALLOWED_ORIGINS=*
```

## Note

The shared proto lives in `apps/proto/ingestion.proto`. Both this service (gRPC
server) and `data-ingestion-service` (gRPC client) reference it at runtime.
