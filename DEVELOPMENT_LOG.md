# FAS Platform — Development Log

## Last Updated: July 2026

---

## Services Status

| Service | Port | Entities | Status |
|---------|------|----------|--------|
| auth-service | 3001 | User, Role, Permission, UserRole (Cognito + RBAC) | ✅ Complete |
| geography-service | 3000 | Continent, Country, Confederation, Federation, Association, City, Stadium | ✅ Complete |
| teams-service | 3002 | Team, Player, Coach, CoachHistory, CoachTacticalAttribute, CoachAttributeScore, FeaturedTeam, Referee | ✅ Complete |
| membership-service | 3003 | SubscriptionCategory, SubscriptionPlan, UserSubscription, SubscriptionPayment | ✅ Complete |
| gateway-service | 3010 | Apollo Federation Router + Payment Webhook Proxy | ✅ Complete |
| competitions-service | — | Seasons, Competitions, Stages, Fixtures, Standings | 🔜 Next |
| matches-service | — | Matches, Events, Stats, LineUps | 🔜 Pending |
| transfers-service | — | TransferMarket, TransferWindows | 🔜 Pending |
| data-ingestion-service | — | OCR pipeline (Signal → MinerU → DB) | 🔜 Pending |

---

## Testing

| Service | Suites | Tests |
|---------|--------|-------|
| @fas/shared | 3 | 24 |
| auth-service | 2 | 16 |
| geography-service | 3 | 6 |
| teams-service | 3 | 6 |
| membership-service | 4 | 18 |
| gateway-service | 2 | 7 |
| **Total** | **17** | **77** |

Pre-push hook runs all tests + build before allowing git push.

---

## Shared Libraries

| Package | Purpose |
|---------|---------|
| `@fas/shared` | SharedModule (JWT, guards, RBAC), enums, pagination, GraphQL utilities, EmailService (SES), CurrentUser decorator |
| `@fas/helpers` | Validators (IsUnique, IsUniqueExceptSelf, ValueExistsValidator) |

---

## Membership Service (Detailed)

### Payment Integration
- **Provider**: Payit (Card + Crypto)
- **Card**: Visa/MC via 3DS authentication
- **Crypto**: USDT_ERC20, TRX_USDT_S2UZ, USDC_ERC20
- **Flow**: Public checkout → Payit 3DS/wallet redirect → callback activates subscription → assigns role
- **Architecture**: Hexagonal (ports: PaymentGateway, UserManagement / adapters: PayitCard, PayitCrypto, AuthService)

### Plans (11 total, 7 categories)
| Plan | Annual | Monthly | Role |
|------|--------|---------|------|
| Clubs | €500 | €50 | CLUB_ADMIN |
| Betting | €500 | €50 | BETTING |
| Media | €250 | €25 | MEDIA |
| Agents | €150 | €15 | AGENT |
| Scouts | €150 | €15 | SCOUT |
| Academies | €50 | €5 | ACADEMY |
| Referees | €15 | €2 | REFEREE |
| Coaches | €15 | €2 | COACH |
| Player Pkg 1 | €25 | €3 | INDIVIDUAL_PLAYER |
| Player Pkg 2 | €15 | €2 | INDIVIDUAL_PLAYER |
| Fans | €15 | €2 | FAN |

### Features
- Public checkout (no auth required for new users)
- Payit Card + Crypto adapters
- Payment callback via Gateway proxy → membership-service
- Subscription expiry cron (daily 08:00 UTC)
- Renewal reminder emails (7 days before expiry)
- Refund mutation (SUPER_ADMIN only, card payments)
- `mySubscription` query for authenticated users
- `paymentStatus` query (polling)
- Customer profile stored in payment record for user creation
- Email templates: welcome, payment confirmation, renewal reminder

---

## RBAC System

### Roles (12)
SUPER_ADMIN, CLUB_ADMIN, BETTING, MEDIA, AGENT, SCOUT, ACADEMY, REFEREE, COACH, INDIVIDUAL_PLAYER, FAN, PUBLIC

### Implementation
- Postgres: roles, permissions, user_roles tables (auth-service)
- Redis cache: permissions loaded on startup, 5min TTL
- Static fallback: ROLE_PERMISSIONS constant in @fas/shared
- PermissionsGuard checks via RbacService.hasAllPermissions()
- SUPER_ADMIN returns ['*'] wildcard

---

## Architecture Patterns

### Per Service Structure
```
src/
├── domain/ports/           (hexagonal only: auth, membership)
├── application/
│   ├── commands/           CQRS write handlers
│   ├── queries/            CQRS read handlers
│   └── jobs/               Scheduled tasks
├── infrastructure/
│   ├── adapters/           Port implementations
│   ├── config/             App, TypeORM, Redis, Payit configs
│   └── persistence/postgres/entities/
└── interfaces/
    ├── graphql/
    │   ├── resolvers/      (barrel: index.ts)
    │   ├── inputs/
    │   └── types/
    └── http/               REST controllers (callbacks)
```

### Code Conventions
- Commands receive `input: CreateXxxInput` (typed from GraphQL input)
- Update inputs use `PartialType(CreateXxxInput)` + id field
- Update handlers use `repo.preload({ ...input })`
- Queries extend `PaginationArgs` from @fas/shared
- Path aliases: @domain/, @infrastructure/, @interfaces/, @application/
- Barrel files for resolvers, entities, commands, queries
- No cross-layer relative imports (use aliases)

---

## Deployment (AWS)

- **Elastic Beanstalk** with Docker Compose
- **CodeBuild** builds Docker images → pushes to ECR → deploys to EB
- **RDS** (PostgreSQL) — separate databases per service (fas_auth, fas_geography, fas_teams, fas_membership)
- **Secrets Manager** stores env vars
- **SES** for transactional emails
- **Build optimization**: `--concurrency=1` for turbo (ARM64 QEMU OOM fix)

---

## Git Workflow

- Branch: `release/development`
- Pre-commit: lint-staged (Prettier + ESLint)
- Pre-push: Jest tests (all services) + turbo build
- Commits with `--no-verify` during development, hooks validate on push

---

## Pending Tasks (Priority Order)

1. **competitions-service** — Seasons, leagues, cups, standings, fixtures
2. **matches-service** — Match events, lineups, stats, live updates
3. **transfers-service** — Transfer windows, player movements, market values
4. **Auth role assignment end-to-end** — Implement `assignRoleByEmail` mutation in auth-service
5. **data-ingestion-service** — OCR pipeline for match sheets
6. **KYC verification** — Document upload + review flow
7. **Gateway hardening** — Query depth limiting, field-level caching
