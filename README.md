# FAS Platform — Backend Monorepo

Microservices monorepo for Football African Statistics.

## Requirements

- Node.js 20+
- pnpm 11+
- Docker (for local infrastructure)
- Turbo (included as a devDependency)

## Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Start infrastructure (PostgreSQL, MongoDB, Redis)
pnpm docker:infra

# 3. Configure environment variables
cp apps/geography-service/.env.example apps/geography-service/.env
cp apps/auth-service/.env.example apps/auth-service/.env

# 4. Start all services in parallel
pnpm dev

# Or start a single service (workspace libs are built automatically):
pnpm dev:auth          # Auth service → http://localhost:3001/graphql
pnpm dev:geography     # Geography service → http://localhost:3000/graphql
pnpm dev:teams         # Teams service → http://localhost:3002/graphql
pnpm dev:membership    # Membership service → http://localhost:3003/graphql
pnpm dev:competitions  # Competitions service → http://localhost:3004/graphql
pnpm dev:data-ingestion # Data ingestion service → http://localhost:3005/graphql
pnpm dev:websocket     # WebSocket service → ws://localhost:3006/graphql
pnpm dev:news          # News service → http://localhost:3007/graphql
pnpm dev:fascast       # FASCAST service → http://localhost:3008/graphql
pnpm dev:gateway       # Gateway service → http://localhost:3010/graphql
```

## Services

| Service | Port | Description |
|---------|------|-------------|
| `@fas/geography-service` | 3000 | Countries, regions, geographic data |
| `@fas/auth-service` | 3001 | Authentication (Cognito), MFA, RBAC |
| `@fas/teams-service` | 3002 | Teams, players, coaches, referees |
| `@fas/membership-service` | 3003 | Memberships, plans, payments |
| `@fas/competitions-service` | 3004 | Seasons, competitions, stages, fixtures, matches, standings |
| `@fas/data-ingestion-service` | 3005 | Document upload, OCR pipeline (MinerU), moderation and AV scanning |
| `@fas/websocket-service` | 3006 (gRPC 50051) | Real-time GraphQL subscriptions (ingestion, standings, media) |
| `@fas/news-service` | 3007 | Editorial news and articles |
| `@fas/fascast-service` | 3008 | FAS podcast: shows and episodes (audio/video) |
| `@fas/gateway-service` | 3010 | Apollo Gateway (federated subgraph composition) |

## Shared libraries

| Package | Description |
|---------|-------------|
| `@fas/shared` | NestJS module with auth (JWT strategy, guards, decorators), GraphQL pagination, enums and validators |
| `@fas/helpers` | Common utilities and helpers shared across services |

### `@fas/shared` — Structure

```
libs/shared/src/
├── shared.module.ts              ← SharedModule.forRoot() (global, DynamicModule)
├── auth/
│   ├── strategies/
│   │   └── jwt.strategy.ts       ← Passport JWT with Cognito JWKS
│   ├── guards/
│   │   ├── jwt-auth.guard.ts     ← Guard to protect endpoints
│   │   ├── roles.guard.ts        ← Role-based guard
│   │   └── permissions.guard.ts  ← Fine-grained permission guard
│   ├── decorators/
│   │   ├── roles.decorator.ts    ← @Roles('ADMIN', 'EDITOR')
│   │   └── permissions.decorator.ts ← @RequirePermissions('players:read')
│   └── interfaces/
│       └── jwt-payload.interface.ts
├── graphql/
│   ├── pagination.ts             ← Generic Paginated<T> + PaginationMeta
│   └── pagination.args.ts        ← PaginationArgs (page, limit)
├── enums/
│   └── roles.enum.ts
├── validators/
│   └── value-exists.validator.ts ← Async validator for database existence
└── index.ts                      ← Barrel exports
```

### Using `SharedModule`

```typescript
import { SharedModule } from '@fas/shared';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    SharedModule.forRoot(), // Registers JwtStrategy + Guards (global)
    // ...
  ],
})
export class AppModule {}
```

`SharedModule.forRoot()` automatically registers:
- `JwtStrategy` (Passport + Cognito JWKS)
- `JwtAuthGuard`, `RolesGuard`, `PermissionsGuard`
- `PassportModule` with the default `jwt` strategy

Decorators and GraphQL utilities are imported directly:

```typescript
import { Roles, RequirePermissions, JwtAuthGuard, PaginationArgs, Paginated } from '@fas/shared';
```

## Architecture

Each service follows hexagonal architecture:

```
src/
├── domain/           # Business core (no external dependencies)
│   ├── entities/     # Entities and aggregates
│   ├── ports/        # Interfaces (contracts)
│   └── services/     # Domain services
├── application/      # Use cases
│   ├── commands/     # Writes (CQRS, geography only)
│   ├── queries/      # Reads (CQRS, geography only)
│   └── services/     # Application services (auth)
├── infrastructure/   # Adapters (implementations)
│   ├── persistence/  # PostgreSQL, MongoDB, Redis
│   ├── cognito/      # AWS Cognito adapter (auth)
│   ├── messaging/    # Event bus
│   └── config/       # Configuration
└── interfaces/       # Inbound ports
    └── graphql/      # Resolvers, types, inputs
```

### CQRS flow (geography-service)

```
[Mutation] → CommandHandler → PostgreSQL (write) → Event → MongoDB (read)
[Query]    → QueryHandler → MongoDB (read) → Response
```

### Hexagonal flow (auth-service)

```
[Mutation] → Resolver → AuthService → AuthProvider (port) → CognitoAdapter
```

## Turbo pipeline

The `dev:*` commands go through Turbo, which builds workspace dependencies (`@fas/shared`, `@fas/helpers`) before starting each service.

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

This ensures that when you change code in `libs/shared/src/`, restarting the service rebuilds the library automatically.

## Testing

We use **Jest** with **ts-jest** for unit tests. Tests cover guards, RBAC services and authentication logic.

### Running tests

```bash
# Auth service (16 tests)
cd apps/auth-service && npx jest

# Shared library (24 tests)
cd libs/shared && npx jest

# With coverage
cd apps/auth-service && npx jest --coverage

# A single file
cd apps/auth-service && npx jest rbac.service.spec.ts

# Watch mode
cd apps/auth-service && npx jest --watch
```

### Test structure

```
apps/auth-service/
├── src/
│   └── application/services/
│       ├── auth.service.spec.ts     ← AuthService tests
│       └── rbac.service.spec.ts     ← RbacService tests (Postgres + Redis)
└── test/
    ├── tsconfig.json                ← Jest types for the IDE
    └── __mocks__/
        └── jwks-rsa.ts              ← Mock for an ESM module incompatible with Jest

libs/shared/src/auth/
├── guards/
│   ├── permissions.guard.spec.ts    ← PermissionsGuard tests
│   └── roles.guard.spec.ts          ← RolesGuard tests
└── rbac/
    └── rbac.service.spec.ts         ← Shared RbacService tests (Redis + fallback)
```

### Git hooks

- **pre-commit**: `lint-staged` (Prettier + ESLint)
- **pre-push**: Runs tests + build. If any test fails, the push is blocked.

## Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | All services with hot reload |
| `pnpm dev:auth` | Auth service only (builds libs first) |
| `pnpm dev:geography` | Geography service only (builds libs first) |
| `pnpm dev:teams` | Teams service only (builds libs first) |
| `pnpm dev:membership` | Membership service only (builds libs first) |
| `pnpm dev:competitions` | Competitions service only (builds libs first) |
| `pnpm dev:data-ingestion` | Data ingestion service only (builds libs first) |
| `pnpm dev:websocket` | WebSocket service only (builds libs first) |
| `pnpm dev:news` | News service only (builds libs first) |
| `pnpm dev:fascast` | FASCAST service only (builds libs first) |
| `pnpm dev:gateway` | Gateway service only |
| `pnpm build` | Build all packages |
| `pnpm lint` | Lint all packages |
| `pnpm test` | Test all packages |
| `pnpm docker:infra` | Start PostgreSQL + MongoDB + Redis |
| `pnpm docker:up` | Start the whole infrastructure + services |
| `pnpm docker:down` | Stop containers |

## Environment variables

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

## Adding a new microservice

1. Create a directory under `apps/<name>-service/`
2. Add a `package.json` named `@fas/<name>-service`
3. Follow the hexagonal structure
4. Import `SharedModule.forRoot()` for authentication
5. Define ports in `domain/` and implement adapters in `infrastructure/`
6. Expose it via GraphQL Federation in `interfaces/graphql/`
7. Add a script to the root `package.json`: `"dev:<name>": "turbo run start:dev --filter=@fas/<name>-service"`
