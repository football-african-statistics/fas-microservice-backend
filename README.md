# FAS Microservice Boilerplate

Plantilla base para microservicios de la plataforma Football African Statistics.

## Quick Start

```bash
# Solo infraestructura (para desarrollo local con pnpm start:dev)
pnpm docker:infra

# Desarrollo completo con Docker (hot-reload)
pnpm docker:dev

# Producción
pnpm docker:prod

# Bajar todo
pnpm docker:down
```

## Arquitectura

```
src/
├── domain/                    # Núcleo (sin dependencias externas)
│   ├── entities/              # Aggregates y entidades
│   ├── value-objects/         # Objetos de valor inmutables
│   ├── repositories/          # Puertos (interfaces)
│   ├── events/                # Eventos de dominio
│   └── services/              # Servicios de dominio
├── application/               # CQRS
│   ├── commands/ + handlers/  # Escritura → PostgreSQL → emite eventos
│   ├── queries/ + handlers/   # Lectura → MongoDB
│   └── dto/
├── infrastructure/            # Adaptadores
│   ├── persistence/postgres/  # TypeORM (write model)
│   ├── persistence/mongo/     # Mongoose (read model)
│   ├── persistence/redis/     # Cache + BullMQ
│   ├── messaging/             # Event bus, colas
│   └── config/
└── interfaces/                # Puertos de entrada
    ├── rest/                  # Controllers
    ├── graphql/               # Resolvers Apollo Federation
    ├── grpc/                  # Inter-service communication
    └── consumers/             # Event consumers
```

## Flujo CQRS

```
[Command] → Handler → PostgreSQL (write) → Domain Event → Sync → MongoDB (read)
[Query]   → Handler → MongoDB (read) → Response
```

## Docker

| Comando | Descripción |
|---------|-------------|
| `pnpm docker:infra` | Levanta solo PostgreSQL + MongoDB + Redis |
| `pnpm docker:dev` | App + infra con hot-reload (monta src/) |
| `pnpm docker:prod` | Build de producción multi-stage |
| `pnpm docker:down` | Baja todos los contenedores |

## Desarrollo sin Docker

```bash
pnpm install
pnpm start:dev
```

## Crear un nuevo microservicio

1. `cp -r fas-microservice-boilerplate fas-<nombre>-service`
2. Editar `name` en `package.json`
3. Editar `SERVICE_NAME` y `POSTGRES_DB` en `.env`
4. Definir entidades en `src/domain/entities/`
5. Crear commands/queries en `src/application/`
6. Implementar adapters en `src/infrastructure/persistence/`
7. Exponer endpoints en `src/interfaces/`

## Variables de entorno

Copiar `.env.example` a `.env`. Los hosts `postgres`, `mongo`, `redis` son los nombres de servicio en Docker Compose.
