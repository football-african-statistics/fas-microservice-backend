# FAS Platform — Backend Monorepo

Monorepo de microservicios para Football African Statistics.

## Requisitos

- Node.js 20+
- pnpm 11+
- Docker (para infraestructura local)
- Turbo (incluido como devDependency)

## Quick Start

```bash
# 1. Instalar dependencias
pnpm install

# 2. Levantar infraestructura (PostgreSQL, MongoDB, Redis)
pnpm docker:infra

# 3. Configurar variables de entorno
cp apps/geography-service/.env.example apps/geography-service/.env
cp apps/auth-service/.env.example apps/auth-service/.env

# 4. Iniciar todos los servicios en paralelo
pnpm dev

# O iniciar un servicio específico (compila libs automáticamente):
pnpm dev:auth          # Auth service → http://localhost:3001/graphql
pnpm dev:geography     # Geography service → http://localhost:3000/graphql
pnpm dev:gateway       # Gateway service → http://localhost:4000/graphql
```

## Servicios

| Servicio | Puerto | Descripción |
|----------|--------|-------------|
| `@fas/auth-service` | 3001 | Autenticación (Cognito), MFA, RBAC |
| `@fas/geography-service` | 3000 | Países, regiones, datos geográficos |
| `@fas/teams-service` | 3002 | Equipos, jugadores, entrenadores, árbitros |
| `@fas/subscriptions-service` | 3003 | Planes, suscripciones, pagos |
| `@fas/gateway-service` | 4000 | Apollo Gateway (composición de subgrafos) |

## Librerías compartidas

| Paquete | Descripción |
|---------|-------------|
| `@fas/shared` | Módulo NestJS con auth (JWT strategy, guards, decorators), paginación GraphQL, enums y validators |
| `@fas/helpers` | Utilidades y helpers comunes entre servicios |

### `@fas/shared` — Estructura

```
libs/shared/src/
├── shared.module.ts              ← SharedModule.forRoot() (global, DynamicModule)
├── auth/
│   ├── strategies/
│   │   └── jwt.strategy.ts       ← Passport JWT con JWKS de Cognito
│   ├── guards/
│   │   ├── jwt-auth.guard.ts     ← Guard para proteger endpoints
│   │   ├── roles.guard.ts        ← Guard basado en roles
│   │   └── permissions.guard.ts  ← Guard basado en permisos granulares
│   ├── decorators/
│   │   ├── roles.decorator.ts    ← @Roles('ADMIN', 'EDITOR')
│   │   └── permissions.decorator.ts ← @RequirePermissions('players:read')
│   └── interfaces/
│       └── jwt-payload.interface.ts
├── graphql/
│   ├── pagination.ts             ← Paginated<T> genérico + PaginationMeta
│   └── pagination.args.ts        ← PaginationArgs (page, limit)
├── enums/
│   └── roles.enum.ts
├── validators/
│   └── value-exists.validator.ts ← Validador async para existencia en DB
└── index.ts                      ← Barrel exports
```

### Uso de `SharedModule`

```typescript
import { SharedModule } from '@fas/shared';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    SharedModule.forRoot(), // Registra JwtStrategy + Guards (global)
    // ...
  ],
})
export class AppModule {}
```

`SharedModule.forRoot()` registra automáticamente:
- `JwtStrategy` (Passport + Cognito JWKS)
- `JwtAuthGuard`, `RolesGuard`, `PermissionsGuard`
- `PassportModule` con estrategia por defecto `jwt`

Los decorators y utilidades de GraphQL se importan directamente:

```typescript
import { Roles, RequirePermissions, JwtAuthGuard, PaginationArgs, Paginated } from '@fas/shared';
```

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

## Pipeline de Turbo

Los comandos `dev:*` pasan por Turbo, que se encarga de compilar las dependencias del workspace (`@fas/shared`, `@fas/helpers`) antes de arrancar cada servicio.

```jsonc
// turbo.json
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "start:dev": { "dependsOn": ["^build"], "cache": false, "persistent": true },
    "lint": { "dependsOn": ["^build"] },
    "test": { "dependsOn": ["^build"], "outputs": ["coverage/**"] },
    "dev": { "cache": false, "persistent": true }
  }
}
```

Esto garantiza que si modificas código en `libs/shared/src/`, al reiniciar el servicio Turbo recompile la lib automáticamente.

## Testing

Se usa **Jest** con **ts-jest** para tests unitarios. Los tests verifican guards, servicios RBAC y la lógica de autenticación.

### Ejecutar tests

```bash
# Auth service (16 tests)
cd apps/auth-service && npx jest

# Shared library (24 tests)
cd libs/shared && npx jest

# Con coverage
cd apps/auth-service && npx jest --coverage

# Un archivo específico
cd apps/auth-service && npx jest rbac.service.spec.ts

# Watch mode
cd apps/auth-service && npx jest --watch
```

### Estructura de tests

```
apps/auth-service/
├── src/
│   └── application/services/
│       ├── auth.service.spec.ts     ← Tests del AuthService
│       └── rbac.service.spec.ts     ← Tests del RbacService (Postgres + Redis)
└── test/
    ├── tsconfig.json                ← Tipos de Jest para el IDE
    └── __mocks__/
        └── jwks-rsa.ts              ← Mock de módulo ESM incompatible con Jest

libs/shared/src/auth/
├── guards/
│   ├── permissions.guard.spec.ts    ← Tests del PermissionsGuard
│   └── roles.guard.spec.ts          ← Tests del RolesGuard
└── rbac/
    └── rbac.service.spec.ts         ← Tests del RbacService compartido (Redis + fallback)
```

### Hooks de Git

- **pre-commit**: `lint-staged` (Prettier + ESLint)
- **pre-push**: Ejecuta tests + build. Si algún test falla, el push se bloquea.

## Comandos

| Comando | Descripción |
|---------|-------------|
| `pnpm dev` | Todos los servicios con hot-reload |
| `pnpm dev:auth` | Solo auth-service (compila libs primero) |
| `pnpm dev:geography` | Solo geography-service (compila libs primero) |
| `pnpm dev:gateway` | Solo gateway-service |
| `pnpm build` | Build de todos los paquetes |
| `pnpm lint` | Lint de todos los paquetes |
| `pnpm test` | Tests de todos los paquetes |
| `pnpm docker:infra` | Levanta PostgreSQL + MongoDB + Redis |
| `pnpm docker:up` | Levanta toda la infraestructura + servicios |
| `pnpm docker:down` | Baja contenedores |

## Variables de entorno

### auth-service (`.env`)

```env
NODE_ENV=development
PORT=3001
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=fas
POSTGRES_PASSWORD=fas
POSTGRES_DB=fas_auth
AWS_REGION=eu-west-3
COGNITO_USER_POOL_ID=eu-west-3_XXXXXXX
COGNITO_CLIENT_ID=your-client-id
COGNITO_CLIENT_SECRET=your-client-secret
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
POSTGRES_DB=fas_geography
MONGO_URI=mongodb://localhost:27017/fas_reads
REDIS_HOST=localhost
REDIS_PORT=6379
```

## Crear un nuevo microservicio

1. Crear directorio en `apps/<nombre>-service/`
2. Agregar `package.json` con nombre `@fas/<nombre>-service`
3. Seguir la estructura hexagonal
4. Importar `SharedModule.forRoot()` para auth
5. Definir ports en `domain/`, implementar adapters en `infrastructure/`
6. Exponer via GraphQL Federation en `interfaces/graphql/`
7. Agregar script en el `package.json` raíz: `"dev:<nombre>": "turbo run start:dev --filter=@fas/<nombre>-service"`
