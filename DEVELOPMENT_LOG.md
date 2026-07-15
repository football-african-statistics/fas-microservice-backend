# FAS Platform — Development Log

## Session: July 2026

### Problems Solved

#### 1. Service Startup Hanging
- **Problem**: `pnpm run auth` hung after SWC compilation
- **Root cause**: `@fas/shared` dist was stale — referenced old file paths
- **Fix**: Added `start:dev` task in `turbo.json` with `dependsOn: ["^build"]` to auto-recompile libs before starting services
- **Additional fix**: Added `--force` flag to dev scripts to skip turbo cache

#### 2. SharedModule Refactor
- Reorganized `@fas/shared` from flat exports to a proper NestJS `DynamicModule`
- `SharedModule.forRoot()` registers JwtStrategy, guards, and PassportModule globally
- Structure: `auth/strategies/`, `auth/guards/`, `auth/decorators/`, `auth/interfaces/`

#### 3. Circular References in TypeORM Entities
- **Problem**: `Cannot access 'EntityName' before initialization`
- **Fix**: Use string-based `@ManyToOne('EntityName', 'relation')` with `import type` instead of direct imports
- Applied in: geography (Confederation↔Federation), teams (Team↔Player, Coach↔CoachHistory)

#### 4. Validation (forbidNonWhitelisted)
- **Problem**: Using multiple `@Args()` with `@ArgsType()` caused "property should not exist" errors
- **Fix**: Created `PaginatedSearchArgs` combining pagination + search in one class
- Created `IsUnique` validator (case-insensitive with `ILike`) for create inputs
- Created `IsUniqueExceptSelf` validator for update inputs (excludes own record)

#### 5. Docker Compose Issues
- Postgres healthcheck: Fixed `pg_isready -U fas` → `pg_isready -U fas -d fas_geography`
- MongoDB: Added auth (fas/fas), silenced verbose logs with `--logpath /dev/null`
- Redis: `RedisService` was reading from non-existent `database.redis.host` key → fixed to read `REDIS_HOST` directly
- Init script: PostgreSQL doesn't support `IF NOT EXISTS` for `CREATE DATABASE` → used `\gexec` pattern
- Teams service: Missing `POSTGRES_DB` env var, missing `TEAMS_SERVICE_URL` in gateway

---

### Architecture Decisions

#### Hexagonal Architecture (per service)
- **geography-service**: No `domain/` layer — CQRS with ORM entities directly (CRUD, no complex business logic)
- **auth-service**: Has `domain/` with ports + entities (Cognito is an external adapter, User has permission logic)
- **teams-service**: No `domain/` layer (same as geography)
- **Future services** (transfers, matches): Will use `domain/` for state machines and business rules

#### Config Organization (geography-service pattern)
```
infrastructure/config/
├── app.config.ts        ← NODE_ENV, PORT, SERVICE_NAME
├── typeorm.config.ts    ← Postgres connection + DataSource for CLI
├── mongoose.config.ts   ← MongoDB connection
└── redis.config.ts      ← Redis/BullMQ connection
```

#### Seed Architecture
```
seeds/
├── seed.ts              ← Entry point (orchestrates by FK dependency order)
├── data/                ← Pure data arrays (easy to update)
└── runners/             ← Functions that insert data using DataSource
```

---

### Services Status

| Service | Port | Entities | Status |
|---------|------|----------|--------|
| auth-service | 3001 | User (Cognito) | ✅ Complete |
| geography-service | 3000 | Continent, Country, Confederation, Federation, Association, City, Stadium | ✅ Complete |
| teams-service | 3002 | Team, Player, Coach, CoachHistory, CoachTacticalAttribute, CoachAttributeScore, FeaturedTeam | ✅ Complete |
| gateway-service | 3010 | Apollo Federation Router | ✅ Complete |
| competitions-service | — | Seasons, Competitions, Stages, Fixtures | 🔜 Next |
| matches-service | — | Matches, Events, Stats, Referees | 🔜 Pending |
| transfers-service | — | TransferMarket | 🔜 Pending |
| subscriptions-service | — | MembershipPlan, UserSubscription | 🔜 Pending |
| data-ingestion-service | — | OCR pipeline (Signal → MinerU → DB) | 🔜 Pending |

---

### Shared Libraries

| Package | Purpose |
|---------|---------|
| `@fas/shared` | SharedModule (JWT, guards), enums, pagination, GraphQL utilities |
| `@fas/helpers` | Validators (IsUnique, IsUniqueExceptSelf, ValueExistsValidator) |

---

### Deployment (AWS)

- **Elastic Beanstalk** with Docker Compose
- **CodeBuild** builds Docker images → pushes to ECR → deploys to EB
- **RDS** (PostgreSQL) — shared across services with separate databases
- **Secrets Manager** stores env vars (`fas/development`, `fas/production`)
- **Build optimization**: Sequential builds with shared ECR layer cache (`build-cache:latest`)

---

### Pending Tasks

1. **Gateway hardening**: Depth limiting (max 5), Redis cache per field
2. **continentMap query**: Cron job (12h) → MongoDB → Redis cache
3. **CompetitionGender enum**: Add to `@fas/shared`
4. **competitions-service**: Next service to implement
5. **data-ingestion-service**: Signal → signal-cli → S3 → OCR → DB
6. **Subscriptions**: Membership plans with permissions control
