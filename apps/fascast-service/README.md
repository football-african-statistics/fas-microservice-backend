# FASCAST service (`@fas/fascast-service`)

FAS podcast microservice (federated GraphQL, port **3008**, database **`fas_fascast`**).

## Model

- **Podcast** (`fascast_podcasts`): a show that groups episodes together (in v1, `FASCAST`).
- **Episode** (`fascast_episodes`): audio and/or video, with a **format** (`NEWS_ROUNDUP`,
  `ANALYSIS`, `INTERVIEW`, `PREVIEW`, `DEBATE`, `SPECIAL`), **topic** (`GENERAL`,
  `CAF`, `NATIONAL_TEAMS`, `CLUB_FOOTBALL`, `TRANSFERS`, `WOMEN`, `YOUTH`,
  `STATISTICS`), language, an August–July season, and an optional related entity.
- Files are stored as **keys** in the private S3 bucket; read URLs are signed per
  query.

## API

Public (only `PUBLISHED` podcasts/episodes):
- `fascastPodcasts`, `fascastPodcast`, `fascastEpisodes`, `fascastEpisode`,
  `fascastEpisodeByNumber`.

Administration (JWT + `SUPER_ADMIN` or `MEDIA` role):
- `fascastAdminPodcasts`, `fascastAdminEpisodes` (include drafts).
- `fascastPodcastCreate/Update/Delete`, `fascastEpisodeCreate/Update/Delete`.
- `fascastRequestUpload` → presigned URL for uploading audio/video/cover art.

## Uploading an episode

1. `fascastRequestUpload(kind: AUDIO|VIDEO|COVER, ownerId, filename, contentType)`.
2. `PUT` the file to the presigned URL (from the browser).
3. `fascastEpisodeCreate/Update` with the returned `key`.

A `PUBLISHED` episode requires `audioKey` or `videoKey`.

## Development

```bash
pnpm --filter @fas/fascast-service build
pnpm --filter @fas/fascast-service test
pnpm --filter @fas/fascast-service start:dev  # http://localhost:3008/graphql
```

Locally with `NODE_ENV=development`, TypeORM uses `synchronize`. In production,
`migrationsRun` runs `src/infrastructure/persistence/migrations` and the database
(`fas_fascast`) is created from `buildspec.yml` or `infra/init-databases.sql`.

## Deployment

- Docker target: `fascast` (port 3008).
- ECR image: `fas/fascast` (build in `buildspec.yml`).
- Compose: internal `fascast` service +
  `FASCAST_SERVICE_URL=http://fascast:3008/graphql` in the gateway.
