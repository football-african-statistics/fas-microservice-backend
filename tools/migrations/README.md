# Database migrations

Each PostgreSQL microservice owns its schema and its migrations:

| Service | Database |
|---|---|
| auth-service | `fas_auth` |
| geography-service | `fas_geography` |
| teams-service | `fas_teams` |
| membership-service | `fas_membership` |
| competitions-service | `fas_competitions` |
| data-ingestion-service | `fas_ingestion` |
| news-service | `fas_news` |
| fascast-service | `fas_fascast` |

Gateway and websocket-service do not own a database.

## Files

- `apps/<service>/src/infrastructure/persistence/data-source.ts`
  TypeORM CLI entry point for that service (same database/credentials as the
  running service).
- `apps/<service>/src/infrastructure/persistence/migrations/`
  Versioned migrations. `0100000000000-InitSchema.ts` is the baseline created
  from the current entities.
- `tools/migrations/migrate.sh`
  Runs `migration:run`, `migration:revert` or `migration:generate` for one
  service.
- `tools/migrations/mark-applied.ts`
  One-time adoption of the baseline in databases whose schema already existed.

## Baseline already adopted

Local PostgreSQL has been checked with `schema:log`: all eight schemas match
their entities. The baseline and existing migrations have been recorded as
applied in the local `migrations` tables, so the next run only executes new
changes.

For a **fresh** database (CI, a new environment), do not use
`mark-applied.ts`; just run migrations:

```bash
bash tools/migrations/migrate.sh run auth-service
bash tools/migrations/migrate.sh run teams-service
# ...repeat for each service
```

## Creating a new migration

Generate against an empty scratch database, never against the working local
schema. Example for `teams-service`:

```bash
createdb fas_teams_scratch
POSTGRES_DB=fas_teams_scratch bash tools/migrations/migrate.sh generate teams-service AddSomething
dropdb fas_teams_scratch
```

Then:

1. Make the migration idempotent (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`)
   because local environments may already have the change via `synchronize`.
2. Implement `down()`.
3. Verify the complete chain on an empty scratch database with
   `bash tools/migrations/migrate.sh run <service>`.
4. Verify it also runs on a copy of production data.

## Applying to existing staging/production databases

These databases were originally created by `synchronize`, so they do not
contain a complete `migrations` history. Adopt the baseline first:

```bash
# One service at a time; never run the baseline over an existing schema.
bash tools/migrations/mark-applied.sh auth-service
```

Only after verifying with `schema:log` that the schema matches the entities.
From that point on, production applies only new migrations:

```bash
bash tools/migrations/migrate.sh run auth-service
```

Prefer running the migration once as a deploy job/one-off task before starting
the new version, instead of relying on every instance's `migrationsRun`.

## Notes

- Local uses `synchronize=true`; production must never use it.
- RDS is PostgreSQL 16. Avoid PG18-only statements.
- Data ingestion runs migrations without a global transaction because enum
  `ALTER TYPE ... ADD VALUE` cannot run inside a transaction.
- Never mark a migration as applied without comparing the schema first.
