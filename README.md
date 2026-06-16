# FAS Platform — Backend Monorepo

Monorepo de microservicios para Football African Statistics.

## Requisitos

- Node.js 20+
- pnpm 11+
- Docker (para infraestructura local)

## Quick Start

```bash
# 1. Instalar dependencias
pnpm install

# 2. Levantar infraestructura (PostgreSQL, MongoDB, Redis)
pnpm docker:infra

# 3. Configurar variables de entorno
cp packages/geography-service/.env.example packages/geography-service/.env
cp packages/auth-service/.env.example packages/auth-service/.env

# 4. Iniciar todos los servicios en paralelo
pnpm dev

# O iniciar un servicio específico:
pnpm dev:auth          # Auth service → http://localhost:3001/graphql
pnpm dev:geography     # Geography service → http://localhost:3000/graphql
```

## Servicios

| Servicio | Puerto | Descripción |
|----------|--------|-------------|
| `@fas/auth-service` | 3001 | Autenticación (Cognito), MFA, permisos |
| `@fas/geography-service` | 3000 | Países, regiones, datos geográficos |
| `@fas/shared` | — | Guards, estrategias JWT, interfaces comunes |

## Arquitectura

Cada servicio sigue arquitectura hexagonal:

```
src/
├── domain/           # Núcleo de negocio (sin dependencias externas)
│   ├── entities/     # Entidades y aggregates
│   ├── ports/        # Interfaces (contratos)
│   └── services/     # Servicios de dominio
├── application/      # Casos de uso
│   ├── commands/     # Escritura (CQRS, solo geography)
│   ├── queries/      # Lectura (CQRS, solo geography)
│   └── services/     # Servicios de aplicación (auth)
├── infrastructure/   # Adaptadores (implementaciones)
│   ├── persistence/  # PostgreSQL, MongoDB, Redis
│   ├── cognito/      # AWS Cognito adapter (auth)
│   ├── messaging/    # Event bus
│   └── config/       # Configuración
└── interfaces/       # Puertos de entrada
    └── graphql/      # Resolvers, types, inputs
```

### Flujo CQRS (geography-service)

```
[Mutation] → CommandHandler → PostgreSQL (write) → Event → MongoDB (read)
[Query]    → QueryHandler → MongoDB (read) → Response
```

### Flujo hexagonal (auth-service)

```
[Mutation] → Resolver → AuthService → AuthProvider (port) → CognitoAdapter
```

## Comandos

| Comando | Descripción |
|---------|-------------|
| `pnpm dev` | Todos los servicios con hot-reload |
| `pnpm dev:auth` | Solo auth-service |
| `pnpm dev:geography` | Solo geography-service |
| `pnpm build` | Build de todos los paquetes |
| `pnpm lint` | Lint de todos los paquetes |
| `pnpm docker:infra` | Levanta PostgreSQL + MongoDB + Redis |
| `pnpm docker:down` | Baja contenedores de infraestructura |

## Variables de entorno

### auth-service (`.env`)

```env
PORT=3001
JWT_SECRET=your-jwt-secret
AWS_REGION=us-east-1
COGNITO_USER_POOL_ID=us-east-1_XXXXXXX
COGNITO_CLIENT_ID=your-client-id
```

### geography-service (`.env`)

```env
NODE_ENV=development
PORT=3000
SERVICE_NAME=fas-geography
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=fas
POSTGRES_PASSWORD=fas
POSTGRES_DB=fas_db
MONGO_URI=mongodb://localhost:27017/fas_reads
REDIS_HOST=localhost
REDIS_PORT=6379
```

## Crear un nuevo microservicio

1. Crear directorio en `packages/`
2. Seguir la estructura hexagonal de arriba
3. Agregar `package.json` con nombre `@fas/<nombre>-service`
4. Definir ports en `domain/`, implementar adapters en `infrastructure/`
5. Exponer via GraphQL en `interfaces/graphql/`
