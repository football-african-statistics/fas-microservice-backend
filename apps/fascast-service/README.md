# FASCAST service (`@fas/fascast-service`)

Microservicio del pódcast de FAS (GraphQL federado, puerto **3008**, BD **`fas_fascast`**).

## Modelo

- **Pódcast** (`fascast_podcasts`): programa que agrupa episodios (en v1, `FASCAST`).
- **Episodio** (`fascast_episodes`): audio y/o vídeo, con **formato** (`NEWS_ROUNDUP`,
  `ANALYSIS`, `INTERVIEW`, `PREVIEW`, `DEBATE`, `SPECIAL`), **temática** (`GENERAL`,
  `CAF`, `NATIONAL_TEAMS`, `CLUB_FOOTBALL`, `TRANSFERS`, `WOMEN`, `YOUTH`,
  `STATISTICS`), idioma, temporada agosto–julio y entidad relacionada opcional.
- Los archivos se guardan como **keys** en el bucket privado S3; las URLs de
  lectura se firman por consulta.

## API

Pública (sólo pódcasts/episodios `PUBLISHED`):
- `fascastPodcasts`, `fascastPodcast`, `fascastEpisodes`, `fascastEpisode`,
  `fascastEpisodeByNumber`.

Administración (JWT + rol `SUPER_ADMIN` o `MEDIA`):
- `fascastAdminPodcasts`, `fascastAdminEpisodes` (incluyen borradores).
- `fascastPodcastCreate/Update/Delete`, `fascastEpisodeCreate/Update/Delete`.
- `fascastRequestUpload` → URL presigned para subir audio/vídeo/portada.

## Subida de un episodio

1. `fascastRequestUpload(kind: AUDIO|VIDEO|COVER, ownerId, filename, contentType)`.
2. `PUT` del archivo a la URL presigned (desde el navegador).
3. `fascastEpisodeCreate/Update` con la `key` devuelta.

Un episodio `PUBLISHED` requiere `audioKey` o `videoKey`.

## Desarrollo

```bash
pnpm --filter @fas/fascast-service build
pnpm --filter @fas/fascast-service test
pnpm --filter @fas/fascast-service start:dev  # http://localhost:3008/graphql
```

En local con `NODE_ENV=development`, TypeORM usa `synchronize`. En producción,
`migrationsRun` ejecuta `src/infrastructure/persistence/migrations` y crea la BD
(`fas_fascast`) desde `buildspec.yml` o `infra/init-databases.sql`.

## Despliegue

- Target Docker: `fascast` (puerto 3008).
- Imagen ECR: `fas/fascast` (build en `buildspec.yml`).
- Compose: servicio `fascast` interno + `FASCAST_SERVICE_URL=http://fascast:3008/graphql`
  en el gateway.
