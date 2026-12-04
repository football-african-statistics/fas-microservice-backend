# Frontend — Resolución de referencias al aprobar documentos

> Alcance: **PLAYER_CV, SQUAD_LIST, MATCH_SHEET**.
>
> Cuando el OCR termina, el documento queda en `REVIEW` con `extractedData` (campos prellenados). Antes de aprobar, el frontend debe **resolver cada referencia a otra entidad** (equipo, jugador, competición, árbitro, estadio): buscar si ya existe en la BD y, si no, crearla. Los UUIDs resueltos se envían en `resolvedReferences` al aprobar. El backend persiste la entidad final con esos IDs.

## Flujo general en el panel de review

```
1. Documento en REVIEW  → mostrar extractedData editable
2. Por cada referencia (club, competición, árbitro, jugadores…):
     a. Buscar por nombre  → query de búsqueda (ver abajo)
     b. Si existe          → el admin la selecciona → guardar su UUID
     c. Si NO existe       → mutation de creación → guardar el UUID nuevo
3. Aprobar → ingestionReview(decision: APPROVED, correctedData, resolvedReferences)
4. El backend publica ingestion.approved → el servicio destino crea/reutiliza la entidad
```

## Queries de búsqueda por nombre (todas aceptan `name`, `page`, `limit`)

Todas devuelven `{ items: [...], meta: { total, page, limit, ... } }` y son públicas (sin auth).

| Entidad | Query | Servicio | Filtro |
|---|---|---|---|
| Jugadores | `players(name, page, limit)` | teams | firstName OR lastName ILIKE |
| Equipos | `teams(name, page, limit)` | teams | name ILIKE |
| Árbitros | `referees(name, page, limit)` | teams | firstName OR lastName ILIKE |
| Competiciones | `competitions(name, page, limit)` | competitions | name ILIKE |
| Federaciones | `federations(name, page, limit)` | geography | name ILIKE |
| Estadios | `stadiums(name, page, limit)` | geography | name ILIKE |

Ejemplo (verificar si un equipo existe):
```graphql
query { teams(name: "ASC POLICE") { items { id name federationId } meta { total } } }
```

Todo va por el gateway federado, así que el frontend usa un solo endpoint GraphQL.

## Mutations de creación (cuando la entidad NO existe)

Requieren rol SUPER_ADMIN o CLUB_ADMIN según la entidad.

```graphql
# Crear equipo — requiere federationId (resolver federación primero)
mutation { teamCreate(input: { name, federationId, isNationalTeam, teamGender }) { id } }

# Crear jugador
mutation { playerCreate(input: { firstName, lastName, dateOfBirth, nationality, position, teamId, shirtNumber, heightCm, weightKg, preferredFoot }) { id } }

# Otros: competitionCreate / federationCreate / stadiumCreate / refereeCreate
```

**Gotcha:** crear un equipo exige `federationId`. Resolvé la federación (buscar/crear) antes de crear el equipo.

## Mutation de aprobación

```graphql
mutation ReviewDocument($input: ReviewDocumentInput!) {
  ingestionReview(input: $input)
}
```

`ReviewDocumentInput`:
- `documentId: ID!`
- `decision: ReviewDecision!` — `APPROVED` | `REJECTED`
- `notes: String` (opcional)
- `correctedData: JSON` (opcional) — el `extractedData` editado por el admin; si se manda, reemplaza el original
- `resolvedReferences: JSON` (opcional) — mapa de referencia → UUID existente (o recién creado)

> El documento debe estar en estado `REVIEW`. Si ya fue aprobado/rechazado, la mutation falla con "Document is not in REVIEW status". Si hace falta reprocesar, usar `ingestionProcess` antes.

## `resolvedReferences` por tipo de documento

Al aprobar, el backend publica `ingestion.approved`. teams-service maneja PLAYER_CV y SQUAD_LIST; competitions-service maneja MATCH_SHEET. Cada servicio filtra por `documentType`.

### PLAYER_CV → crea/reutiliza PLAYER en teams-service
```json
{
  "playerId": "uuid-opcional-si-el-jugador-ya-existe",
  "currentClubId": "uuid-del-equipo-actual",
  "teamMap": "{\"TOGO\":\"uuid\",\"BENIN\":\"uuid\",\"ASCK\":\"uuid\",\"ASEC MIMOSAS\":\"uuid\"}"
}
```
- Si mandás `playerId`, reutiliza ese jugador y le agrega caps/achievements.
- Si no, hace find-or-create por (firstName, lastName) y linkea al `currentClubId`.
- Los `internationalCaps` y `achievements` del `extractedData` se persisten con **referencias a entidades Team** (FK), no como texto.

#### `teamMap` — resolución de equipos en caps y achievements (IMPORTANTE)

Los `internationalCaps` y `achievements` referencian equipos por **UUID (FK a Team)**, no por string. El frontend debe:
1. Recolectar todos los nombres de equipo que aparecen en caps (`team`, `opponent`) y achievements (`club`).
2. Por cada uno: buscar con `teams(name:)` → si existe, usar su UUID; si no y el admin quiere persistirlo, crearlo con `teamCreate` (requiere `federationId`).
3. Armar `teamMap`: un JSON string `{ "NOMBRE TAL CUAL EN EL CAP": "team-uuid", ... }` y mandarlo en `resolvedReferences.teamMap`.

**Reglas de persistencia (backend):**
| Campo | FK | Si NO está en teamMap |
|---|---|---|
| `internationalCaps[].team` (selección del jugador) | `team_id` **requerido** | **el cap se OMITE** (no se guarda) |
| `internationalCaps[].opponent` (rival) | `opponent_team_id` nullable | el cap se guarda sin rival |
| `achievements[].club` | `team_id` nullable | el achievement se guarda sin club |

- El match de nombres es case-insensitive ("togo" resuelve "TOGO").
- Las selecciones nacionales (TOGO, BENIN, NIGER...) son `Team` con `isNationalTeam: true`.
- **Implicación clave:** si querés que TODOS los caps se persistan, tenés que resolver la selección del jugador (ej. "TOGO", "TOGO U23") en el `teamMap`. Los caps cuya `team` no se resuelva se descartan silenciosamente.
- Los rivales que no resuelvas quedan con `opponent_team_id = null` (el cap igual se guarda).

### SQUAD_LIST → crea/reutiliza N PLAYERS en teams-service
```json
{
  "teamId": "uuid-del-equipo-de-la-lista"
}
```
- Itera `extractedData.players[]`, find-or-create por nombre, todos linkeados a `teamId`.

### MATCH_SHEET → crea Match (+ MatchEvents) en competitions-service
```json
{
  "homeTeamId": "uuid",      // REQUERIDO
  "awayTeamId": "uuid",      // REQUERIDO
  "fixtureId": "uuid",       // REQUERIDO (el Match no puede existir sin fixture)
  "refereeId": "uuid",       // opcional
  "stadiumId": "uuid",       // opcional
  "matchId": "uuid",         // opcional, para reutilizar un match existente
  "playerMap": "{\"MOUSSA JIDOU\":\"player-uuid\",\"MODOU DIOUF\":\"player-uuid\"}"
}
```
- **`fixtureId` es obligatorio.** Un Match cuelga de la jerarquía competición → temporada → stage → fixture (jornada). El frontend debe resolver/crear esa cadena y pasar el `fixtureId` final. Sin él, el match NO se crea (se logea un warning).
- `homeTeamId` / `awayTeamId` obligatorios.
- **`playerMap`**: JSON string que mapea el NOMBRE de cada jugador (tal como salió en el OCR) → su UUID. Se usa para linkear los eventos (goles, tarjetas, sustituciones) a jugadores reales. Los eventos cuyo jugador no esté en el mapa se omiten (no se puede crear un MatchEvent sin `player_id`).
- El estado del match se setea a `FINISHED` si hay score, si no `SCHEDULED`.

## Orden de resolución recomendado (cascada de dependencias)

```
MATCH_SHEET:
  1. Federación (federations → federationCreate)
  2. Competición (competitions → competitionCreate)   [depende de temporada]
  3. Stage + Fixture (jornada)                          [depende de competición]
  4. homeTeam / awayTeam (teams → teamCreate)           [dependen de federación]
  5. Referee (referees → refereeCreate)
  6. Estadio (stadiums → stadiumCreate)
  7. Jugadores de lineup (players → playerCreate)       [para armar playerMap]

PLAYER_CV:
  1. Federación → 2. currentClub + equipos de caps/achievements (teams) → 3. player
     (armar teamMap con todas las selecciones/clubes)

SQUAD_LIST:
  1. Federación → 2. team → (players se crean solos al aprobar)
```

## Ejemplo end-to-end (PLAYER_CV)

```graphql
# 1. ¿Existe el club actual?
query { teams(name: "ASCK") { items { id name } } }        # → no existe

# 2. ¿Existe la federación?
query { federations(name: "Togo") { items { id name } } }  # → { id: "fed-tgo" }

# 3. Crear el club actual y las selecciones que aparecen en caps
mutation { teamCreate(input: { name: "ASCK", federationId: "fed-tgo" }) { id } }                       # → team-asck
mutation { teamCreate(input: { name: "TOGO", federationId: "fed-tgo", isNationalTeam: true }) { id } } # → team-togo
# ...resolver/crear BENIN, NIGER, etc. para el teamMap

# 4. Aprobar con las referencias resueltas
mutation {
  ingestionReview(input: {
    documentId: "doc-123",
    decision: APPROVED,
    correctedData: { firstName: "Koffi Benjamin", lastName: "Holete", nationality: "TGO", position: "DEFENDER", internationalCaps: [...], achievements: [...] },
    resolvedReferences: {
      currentClubId: "team-asck",
      teamMap: "{\"TOGO\":\"team-togo\",\"BENIN\":\"team-benin\",\"ASCK\":\"team-asck\"}"
    }
  })
}
# → teams-service crea el PLAYER linkeado a ASCK, con caps y achievements referenciando Teams
```

## Mapeo campo-por-campo (qué renderizar en el panel de review)

Leyenda:
- **Input** → campo de texto/número editable. El valor final va en `correctedData`.
- **Select** → dropdown con opciones fijas (enum).
- **Referencia** → buscador (autocomplete): busca por nombre, selecciona existente o crea. El UUID va en `resolvedReferences`.
- **Tabla editable** → lista de filas (agregar/quitar/editar). Va en `correctedData`.

### PLAYER_CV — `extractedData`

| Campo | Tipo UI | Va en | Notas |
|---|---|---|---|
| `firstName` | Input | correctedData | requerido |
| `lastName` | Input | correctedData | requerido |
| `dateOfBirth` | Input (date) | correctedData | ISO YYYY-MM-DD |
| `nationality` | Input / Select | correctedData | ISO-3 (TGO, CMR...) |
| `position` | Select | correctedData | GOALKEEPER / DEFENDER / MIDFIELDER / FORWARD |
| `shirtNumber` | Input (number) | correctedData | suele venir null (está en fotos) |
| `heightCm` | Input (number) | correctedData | |
| `weightKg` | Input (number) | correctedData | |
| `preferredFoot` | Select | correctedData | LEFT / RIGHT / AMBIDEXTROUS |
| `placeOfBirth` | Input | correctedData | |
| `languages` | Input (tags) | correctedData | array de strings |
| `email` | Input | correctedData | |
| `currentClub` (texto) | **Referencia → `teams`** | resolvedReferences.**currentClubId** | club actual del jugador |
| `transfers[]` | Tabla editable | correctedData | { clubName, startYear, endYear, division, country } — histórico en jsonb, NO se persiste como entidad |
| `internationalCaps[]` | Tabla editable + **Referencia por fila → `teams`** | correctedData + **teamMap** | { date, team, competition, opponent } — `team` y `opponent` se resuelven a Team FK vía teamMap |
| `achievements[]` | Tabla editable + **Referencia por fila → `teams`** | correctedData + **teamMap** | { title, year, club } — `club` se resuelve a Team FK vía teamMap |

**Referencias a resolver:**
- `currentClub` → `currentClubId` (club actual)
- Cada equipo en caps (`team`, `opponent`) y achievements (`club`) → `teamMap` (nombre→UUID)

**Regla FK:** el `team` de un cap (la selección del jugador) es obligatorio — si no lo resolvés en el teamMap, ese cap NO se persiste. El `opponent` y el `club` de achievement son opcionales (se guardan sin equipo si no se resuelven).

### SQUAD_LIST — `extractedData`

| Campo | Tipo UI | Va en | Notas |
|---|---|---|---|
| `teamName` (texto) | **Referencia → `teams`** | resolvedReferences.**teamId** | el equipo de la lista |
| `coach` | Input | correctedData | (informativo) |
| `players[]` | Tabla editable | correctedData | { shirtNumber, name, role } — se crean como PLAYER al aprobar, todos linkeados a `teamId` |

**Referencias a resolver:** solo `teamName` → `teamId`.

### MATCH_SHEET — `extractedData`

| Campo | Tipo UI | Va en | Notas |
|---|---|---|---|
| `homeTeam` (texto) | **Referencia → `teams`** | resolvedReferences.**homeTeamId** | requerido |
| `awayTeam` (texto) | **Referencia → `teams`** | resolvedReferences.**awayTeamId** | requerido |
| `competition` (texto) | **Referencia → `competitions`** | (para armar el fixture) | requerido para llegar al fixtureId |
| — fixture/jornada — | **Referencia → stage/fixture** | resolvedReferences.**fixtureId** | requerido (Match FK NOT NULL) |
| `venue` (texto) | **Referencia → `stadiums`** | resolvedReferences.**stadiumId** | opcional |
| `referee` (texto) | **Referencia → `referees`** | resolvedReferences.**refereeId** | opcional |
| `matchDate` | Input (date) | correctedData | |
| `homeScore` / `awayScore` | Input (number) | correctedData | |
| `homeCoach` / `awayCoach` | Input | correctedData | informativo |
| `homeLineup[]` / `awayLineup[]` | Tabla editable + **Referencia por fila → `players`** | correctedData + `playerMap` | cada jugador se busca/crea; su UUID se agrega a `playerMap` |
| `goals` / `yellowCards` / `redCards` / `substitutions` | Tabla editable | correctedData | los eventos se linkean a jugadores vía `playerMap` |

**Referencias a resolver:** `homeTeamId`, `awayTeamId`, `fixtureId` (requeridos), `refereeId`, `stadiumId` (opcionales), y `playerMap` (JSON string `{ "NOMBRE": "uuid" }` con los jugadores de los lineups).

## Notas

- **Find-or-create por nombre** es la red de seguridad para PLAYER (PLAYER_CV/SQUAD_LIST): si el front no resuelve un jugador, el backend lo crea por nombre. Para caps/achievements y para los eventos de MATCH_SHEET, la resolución a UUID (teamMap / playerMap) SÍ es necesaria — lo no resuelto se omite según las reglas de cada tabla.
- La creación de la jerarquía competición→stage→fixture para MATCH_SHEET queda del lado del frontend (mutations de competitions-service: `competitionCreate` + stage/fixture).
- Verificá el estado del documento en `REVIEW` antes de aprobar.
