-- ===========================================================================
-- SCRIPT DE CREACIÓN DE BASE DE DATOS - PLATAFORMA FAS v2.0
-- MOTOR: PostgreSQL v13+
-- ORDENACIÓN: Basada en grafo de dependencias jerárquicas
-- ===========================================================================

-- Habilitar extensión para la generación de identificadores UUIDv4
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ===========================================================================
-- 0. DEFINICIÓN DE TIPOS ENUMERADOS (DOMINIOS DE NEGOCIO)
-- ===========================================================================
CREATE TYPE competition_format AS ENUM ('ROUND_ROBIN', 'KNOCKOUT', 'HYBRID');
CREATE TYPE match_status AS ENUM ('SCHEDULED', 'LIVE', 'FINISHED', 'POSTPONED');
CREATE TYPE event_type AS ENUM ('GOAL', 'YELLOW_CARD', 'RED_CARD', 'SUBSTITUTION');
CREATE TYPE transfer_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');
CREATE TYPE transfer_type AS ENUM ('PERMANENT', 'LOAN', 'FREE_AGENT');
CREATE TYPE player_position AS ENUM ('GOALKEEPER', 'DEFENDER', 'MIDFIELDER', 'FORWARD');
CREATE TYPE preferred_foot_type AS ENUM ('LEFT', 'RIGHT', 'AMBIDEXTROUS');
CREATE TYPE data_classification AS ENUM ('PUBLIC', 'RESTRICTED', 'CONFIDENTIAL');
CREATE TYPE competition_gender AS ENUM ('MASCULINE', 'FEMININE', 'MIXED');

-- ===========================================================================
-- 1. CAPA DE GOBERNANZA E INSTITUCIONAL
-- ===========================================================================

CREATE TABLE GOVERNANCE_CONFEDERATION (
    confederation_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    acronym VARCHAR(10) NOT NULL UNIQUE,
    slug TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE GOVERNANCE_FEDERATION (
    federation_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    confederation_id UUID NOT NULL,
    name VARCHAR(120) NOT NULL,
    country_code VARCHAR(3) NOT NULL UNIQUE,
    slug TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_fed_confederation FOREIGN KEY (confederation_id) 
		REFERENCES GOVERNANCE_CONFEDERATION (confederation_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- ===========================================================================
-- 2. CAPA DE CLUBES, ENTRENADORES Y JUGADORES (TEAMS & PEOPLE)
-- ===========================================================================

CREATE TABLE TEAMS (
    team_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    federation_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    logo_url VARCHAR(255),
    is_national_team BOOLEAN NOT NULL DEFAULT FALSE,
	team_gender competition_gender NOT NULL DEFAULT 'MASCULINE',
	home_stadium_id UUID,
    slug TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_team_federation FOREIGN KEY (federation_id) 
        REFERENCES GOVERNANCE_FEDERATION (federation_id) ON DELETE RESTRICT ON UPDATE CASCADE
	CONSTRAINT fk_team_home_stadium FOREIGN KEY (home_stadium_id) 
		REFERENCES STADIUM (stadium_id) ON DELETE RESTRICT ON UPDATE CASCADE;
);

CREATE TABLE PLAYER (
    player_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id UUID, -- NULL representa que es Agente Libre (Free Agent)
	youth_academy_id UUID, -- Academia de procedencia
    first_name VARCHAR(75) NOT NULL,
    last_name VARCHAR(75) NOT NULL,
    date_of_birth DATE NOT NULL,
    nationality VARCHAR(3) NOT NULL,
    position player_position NOT NULL,
    shirt_number INT,
    height_cm INT,
    weight_kg INT,
    preferred_foot preferred_foot_type NOT NULL DEFAULT 'RIGHT',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    data_tier data_classification NOT NULL DEFAULT 'PUBLIC',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_player_club FOREIGN KEY (team_id) 
        REFERENCES TEAMS (team_id) ON DELETE SET NULL ON UPDATE CASCADE,
	CONSTRAINT fk_player_youth_academy FOREIGN KEY (youth_academy_id) 
		REFERENCES youth_academies (academy_id) ON DELETE SET NULL ON UPDATE CASCADE;
    CONSTRAINT chk_shirt_number CHECK (shirt_number BETWEEN 1 AND 99),
    CONSTRAINT chk_height CHECK (height_cm BETWEEN 120 AND 250),
    CONSTRAINT chk_weight CHECK (weight_kg BETWEEN 40 AND 150)
);

-- ===========================================================================
-- 3. ESTRUCTURACIÓN DE TORNEOS Y CALENDARIOS (COMPETITIONS & SEASONS)
-- ===========================================================================

CREATE TABLE SEASONS (
    season_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT chk_season_dates CHECK (end_date >= start_date)
);

CREATE TABLE COMPETITIONS (
    competition_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    federation_id UUID, -- NULL representa torneos continentales regulados por la confederación (ej. CAF)
    season_id UUID NOT NULL,
    name VARCHAR(150) NOT NULL,
    format_type competition_format NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
	gender competition_gender NOT NULL DEFAULT 'MASCULINE',
	division_level INT NOT NULL DEFAULT 1,
	created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_comp_federation FOREIGN KEY (federation_id) 
        REFERENCES GOVERNANCE_FEDERATION (federation_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_comp_season FOREIGN KEY (season_id) 
        REFERENCES SEASONS (season_id) ON DELETE RESTRICT ON UPDATE CASCADE,
	CONSTRAINT chk_division_level CHECK (division_level BETWEEN 1 AND 10);
);

CREATE TABLE STAGES (
    stage_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    competition_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    sequence_order INT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_stage_competition FOREIGN KEY (competition_id) 
        REFERENCES COMPETITIONS (competition_id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE FIXTURES_MATCHDAYS (
    fixture_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stage_id UUID NOT NULL,
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_fixture_stage FOREIGN KEY (stage_id) 
        REFERENCES STAGES (stage_id) ON DELETE CASCADE ON UPDATE CASCADE
);

-- ===========================================================================
-- 4. CAPA TRANSACCIONAL EN DIRECTO (MATCHES & EVENTS)
-- ===========================================================================

CREATE TABLE MATCHES (
    match_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fixture_id UUID NOT NULL,
    home_team_id UUID NOT NULL,
    away_team_id UUID NOT NULL,
    stadium_id UUID,
    date_time TIMESTAMP WITH TIME ZONE NOT NULL,
    score_home INT DEFAULT NULL,
    score_away INT DEFAULT NULL,
    status match_status NOT NULL DEFAULT 'SCHEDULED',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_match_fixture FOREIGN KEY (fixture_id) 
        REFERENCES FIXTURES_MATCHDAYS (fixture_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_match_home FOREIGN KEY (home_team_id) 
        REFERENCES TEAMS (team_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_match_away FOREIGN KEY (away_team_id) 
        REFERENCES TEAMS (team_id) ON DELETE RESTRICT ON UPDATE CASCADE,
	CONSTRAINT fk_match_stadium 
		FOREIGN KEY (stadium_id) REFERENCES STADIUM(stadium_id) ON DELETE RESTRICT;
    CONSTRAINT chk_different_teams CHECK (home_team_id <> away_team_id),
    CONSTRAINT chk_score_home_positive CHECK (score_home >= 0),
    CONSTRAINT chk_score_away_positive CHECK (score_away >= 0)
);

CREATE TABLE MATCH_EVENTS (
    event_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_id UUID NOT NULL,
    minute INT NOT NULL,
    event_type event_type NOT NULL,
    player_id UUID NOT NULL,
    player2_id UUID, -- Utilizado para asistencias o cambios de jugador
    description TEXT,
    ocr_source_flag BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE si vino de MinerU
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_event_match FOREIGN KEY (match_id) 
        REFERENCES MATCHES (match_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_event_player FOREIGN KEY (player_id) 
        REFERENCES PLAYER (player_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_event_player2 FOREIGN KEY (player2_id) 
        REFERENCES PLAYER (player_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_minute_range CHECK (minute BETWEEN 1 AND 130)
);

-- ===========================================================================
-- 5. EXTENSIONES v2.0 (ESTADÍSTICAS AVANZADAS Y MERCADO ECONÓMICO)
-- ===========================================================================

CREATE TABLE player_match_statistic (
    player_stat_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_id UUID NOT NULL,
    player_id UUID NOT NULL,
    team_id UUID NOT NULL,
    minutes_played INT NOT NULL DEFAULT 0,
    goals INT NOT NULL DEFAULT 0,
    assists INT NOT NULL DEFAULT 0,
    shots_on_target INT NOT NULL DEFAULT 0,
    shots_off_target INT NOT NULL DEFAULT 0,
    passes_completed INT NOT NULL DEFAULT 0,
    passes_total INT NOT NULL DEFAULT 0,
    fouls_committed INT NOT NULL DEFAULT 0,
    fouls_drawn INT NOT NULL DEFAULT 0,
    yellow_cards INT NOT NULL DEFAULT 0,
    red_cards INT NOT NULL DEFAULT 0,
    distance_covered_km NUMERIC(4,2) DEFAULT 0.00,
    data_tier data_classification NOT NULL DEFAULT 'PUBLIC',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_p_stat_match FOREIGN KEY (match_id) REFERENCES MATCHES (match_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_p_stat_player FOREIGN KEY (player_id) REFERENCES PLAYER (player_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_p_stat_club FOREIGN KEY (team_id) REFERENCES TEAMS (team_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT uq_player_match UNIQUE (match_id, player_id),
    CONSTRAINT chk_minutes CHECK (minutes_played BETWEEN 0 AND 120),
    CONSTRAINT chk_yellow CHECK (yellow_cards BETWEEN 0 AND 2),
    CONSTRAINT chk_red CHECK (red_cards BETWEEN 0 AND 1)
);

CREATE TABLE team_match_statistic (
    team_stat_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_id UUID NOT NULL,
    team_id UUID NOT NULL,
    possession_percentage INT NOT NULL,
    total_shots INT NOT NULL DEFAULT 0,
    shots_on_goal INT NOT NULL DEFAULT 0,
    corners INT NOT NULL DEFAULT 0,
    offsides INT NOT NULL DEFAULT 0,
    goalkeeper_saves INT NOT NULL DEFAULT 0,
    data_tier data_classification NOT NULL DEFAULT 'PUBLIC',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_t_stat_match FOREIGN KEY (match_id) REFERENCES MATCHES (match_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_t_stat_club FOREIGN KEY (team_id) REFERENCES TEAMS (team_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT uq_club_match UNIQUE (match_id, team_id),
    CONSTRAINT chk_possession CHECK (possession_percentage BETWEEN 0 AND 100)
);

CREATE TABLE transfer_market (
    transfer_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL,
    source_team_id UUID, -- NULL si viene de Agente Libre
    destination_team_id UUID NOT NULL,
    transfer_date DATE NOT NULL,
    type_of_transfer transfer_type NOT NULL DEFAULT 'PERMANENT',
    fee_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00,
    player_salary_annually NUMERIC(15,2),
    contract_duration_years INT NOT NULL,
    status transfer_status NOT NULL DEFAULT 'PENDING',
    approved_by_federation_id UUID NOT NULL,
    data_tier data_classification NOT NULL DEFAULT 'RESTRICTED',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_transfer_player FOREIGN KEY (player_id) REFERENCES PLAYER (player_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_transfer_source FOREIGN KEY (source_team_id) REFERENCES TEAMS (team_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_transfer_dest FOREIGN KEY (destination_team_id) REFERENCES TEAMS (team_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_transfer_fed FOREIGN KEY (approved_by_federation_id) REFERENCES GOVERNANCE_FEDERATION (federation_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_different_clubs CHECK (source_team_id <> destination_team_id),
    CONSTRAINT chk_fee CHECK (fee_amount >= 0.00),
    CONSTRAINT chk_duration CHECK (contract_duration_years BETWEEN 1 AND 10)
);

-- ===========================================================================
-- 6. CREACIÓN DE ÍNDICES DE ALTO RENDIMIENTO (DB PERFORMANCE TUNING)
-- ===========================================================================

-- Índices para búsquedas transaccionales y de calendario en tiempo real
CREATE INDEX idx_matches_fixture ON MATCHES(fixture_id);
CREATE INDEX idx_matches_status ON MATCHES(status) WHERE status = 'LIVE';
CREATE INDEX idx_match_events_lookup ON MATCH_EVENTS(match_id, minute ASC);

-- Índices analíticos para estadísticas v2.0
CREATE INDEX idx_p_stat_player ON player_match_statistic(player_id);
CREATE INDEX idx_p_stat_match ON player_match_statistic(match_id);
CREATE INDEX idx_t_stat_match ON team_match_statistic(match_id);

-- Índices de auditoría y control financiero
CREATE INDEX idx_transfer_player ON transfer_market(player_id);
CREATE INDEX idx_transfer_status ON transfer_market(status);
CREATE INDEX idx_player_lookup_club ON PLAYER(team_id) WHERE is_active = TRUE;

CREATE INDEX idx_competitions_gender ON COMPETITIONS(gender) WHERE is_active = TRUE;
CREATE INDEX idx_competitions_fed_hierarchy ON COMPETITIONS(federation_id, division_level) WHERE federation_id IS NOT NULL;
CREATE INDEX idx_teams_gender ON TEAMS(team_gender);

INDEX idx_competitions_division ON COMPETITIONS(division_level);

-- ===========================================================================
-- 7. CAPA DE SEGURIDAD AVANZADA (ROW LEVEL SECURITY - BRECHA 22 MITIGATION)
-- ===========================================================================

-- Forzar el aislamiento de datos para transacciones financieras restringidas de la federación
ALTER TABLE transfer_market ENABLE ROW LEVEL SECURITY;

-- Índice para acelerar búsquedas de plantillas completas pertenecientes a un club
CREATE INDEX idx_player_club ON player(team_id) WHERE team_id IS NOT NULL;

-- Índice compuesto para búsquedas rápidas por nombre y apellido en el buscador de la App
CREATE INDEX idx_player_names ON player(last_name, first_name);




-- ===========================================================================
-- TABLA: FEATURED_TEAMS (Control de Equipos Destacados por Confederación)
-- Clasificación de Seguridad: PUBLIC (Métricas de exposición)
-- ===========================================================================
CREATE TABLE featured_teams (
    featured_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id UUID NOT NULL,
    confederation_id UUID NOT NULL,
    featured_reason VARCHAR(255), -- Ej. 'Campeón CAF Champions League', 'Tendencia Global'
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE, -- NULL si es indefinido
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_featured_team FOREIGN KEY (team_id) REFERENCES team (team_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_featured_confederation FOREIGN KEY (confederation_id) REFERENCES governance_confederation (confederation_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT uq_team_confederation_active UNIQUE (team_id, confederation_id) -- Evita duplicar el mismo equipo activo en la misma confederación
);

-- Índice para optimizar la consulta masiva del frontend
CREATE INDEX idx_featured_active ON featured_teams(confederation_id) WHERE is_active = TRUE;

-- ===========================================================================
-- Tablas para COACH
-- ===========================================================================

-- Estructura maestra del Entrenador
CREATE TABLE coach (
    coach_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    current_team_id UUID,
    first_name VARCHAR(75) NOT NULL,
    last_name VARCHAR(75) NOT NULL,
    date_of_birth DATE NOT NULL,
    nationality VARCHAR(3) NOT NULL,
    languages VARCHAR(50)[] NOT NULL,
    license_type VARCHAR(50) NOT NULL,
    contract_until DATE,
    assistant_name VARCHAR(150),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
);

-- Estructura de Trayectoria (Historial)
CREATE TABLE coach_history (
    history_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    coach_id UUID NOT NULL,
    team_name VARCHAR(100) NOT NULL,
    country_code VARCHAR(3) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'Head Coach',
    start_year INT NOT NULL,
    end_year INT,
    achievement_badge VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_history_coach FOREIGN KEY (coach_id) REFERENCES coach(coach_id) ON DELETE CASCADE,
    CONSTRAINT chk_years CHECK (end_year >= start_year)
);

-- Índices para optimizar la carga del perfil del Frontend
CREATE INDEX idx_coach_history_lookup ON coach_history(coach_id, start_year DESC);


-- 1. Eliminar la estructura previa de atributos monolíticos si existiese
DROP TABLE IF EXISTS coach_tactical_attribute CASCADE;
-- 2. Crear la Tabla Maestra / Catálogo de Atributos
CREATE TABLE coach_tactical_attribute (
    attribute_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(30) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
-- 3. Crear la Tabla de Rompimiento de Puntuaciones (Historial + Actual)
CREATE TABLE coach_attribute_score (
    score_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    coach_id UUID NOT NULL,
    attribute_id UUID NOT NULL,
    score_value INT NOT NULL,
    evaluation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_score_coach FOREIGN KEY (coach_id) REFERENCES coach(coach_id) ON DELETE CASCADE,
    CONSTRAINT fk_score_attribute FOREIGN KEY (attribute_id) REFERENCES coach_tactical_attribute(attribute_id) ON DELETE RESTRICT,
    CONSTRAINT chk_score_range CHECK (score_value BETWEEN 1 AND 100)
);
-- 4. ÍNDICE CRÍTICO: Garantiza que un entrenador SOLO tenga UN puntaje activo por cada tipo de atributo
CREATE UNIQUE INDEX uq_coach_attribute_current 
ON coach_attribute_score(coach_id, attribute_id) 
WHERE is_current = TRUE;
-- 5. ÍNDICE DE RENDIMIENTO: Optimiza la carga de analíticas de búsqueda masiva
CREATE INDEX idx_lookup_scores ON coach_attribute_score(coach_id) WHERE is_current = TRUE;

INSERT INTO coach_tactical_attribute (code, display_name, description) VALUES
('TACTICAL_FLEXIBILITY', 'Flexibilidad Táctica', 'Capacidad del DT para alterar sistemas de juego en base al rival.'),
('HIGH_PRESSURE', 'Presión Alta', 'Intensidad y posicionamiento del bloque ofensivo para asfixiar la salida.'),
('YOUTH_DEVELOPMENT', 'Desarrollo Juvenil', 'Tasa de promoción e inclusión de futbolistas provenientes de las canteras.'),
('PEOPLE_MANAGEMENT', 'Gestión de Personas', 'Liderazgo, manejo de vestuario, moral de la plantilla y resolución de conflictos.');

/*EJEMPLO DE CONSULTA*/
SELECT 
    c.coach_id,
    c.first_name,
    c.last_name,
    jsonb_object_agg(a.code, s.score_value) AS training_attributes
FROM coach c
INNER JOIN coach_attribute_score s ON c.coach_id = s.coach_id AND s.is_current = TRUE
INNER JOIN coach_tactical_attribute a ON s.attribute_id = a.attribute_id
WHERE c.coach_id = :coachId
GROUP BY c.coach_id;

/*EJEMPLO DEL JSON PARA EL FRONTEND*/
{
  "coach_id": "8fa21b7c-...",
  "full_name": "Marc Brys",
  "training_attributes": {
    "HIGH_PRESSURE": 82,
    "YOUTH_DEVELOPMENT": 79,
    "PEOPLE_MANAGEMENT": 85,
    "TACTICAL_FLEXIBILITY": 88
  }
}



-- ===========================================================================
-- MÓDULO DE ARBITRAJE Y DESIGNACIONES (FAS PLATFORM v2.2)
-- MOTOR: PostgreSQL v13+
-- ===========================================================================

-- 1. Crear Tabla Maestra de Árbitros
CREATE TABLE referees (
    referee_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    federation_id UUID NOT NULL,
    first_name VARCHAR(75) NOT NULL,
    last_name VARCHAR(75) NOT NULL,
    date_of_birth DATE NOT NULL,
    badge_type VARCHAR(30) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
	nationality VARCHAR(3) NOT NULL DEFAULT 'CMR',
	city VARCHAR(100) NOT NULL DEFAULT 'Yaoundé',
	is_fifa_badge BOOLEAN NOT NULL DEFAULT FALSE,
	referee_division INT NOT NULL DEFAULT 1;
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_referee_federation FOREIGN KEY (federation_id) 
        REFERENCES GOVERNANCE_FEDERATION (federation_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_badge_type CHECK (badge_type IN ('FIFA_INTERNATIONAL', 'NATIONAL_A', 'NATIONAL_B'))
	CONSTRAINT chk_referee_division_range CHECK (referee_division BETWEEN 1 AND 5)
);

-- 2. Crear Tabla de Designaciones / Asignaciones por Partido
CREATE TABLE match_referee_assignments (
    assignment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_id UUID NOT NULL,
    referee_id UUID NOT NULL,
    referee_role VARCHAR(30) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_assign_match FOREIGN KEY (match_id) REFERENCES MATCHES (match_id) ON DELETE CASCADE,
    CONSTRAINT fk_assign_referee FOREIGN KEY (referee_id) REFERENCES referees (referee_id) ON DELETE RESTRICT,
    CONSTRAINT chk_referee_role CHECK (referee_role IN ('HEAD_COACH', 'ASSISTANT_1', 'ASSISTANT_2', 'FOURTH_OFFICIAL', 'VAR', 'AVAR')),
    CONSTRAINT uq_match_referee_role UNIQUE (match_id, referee_role), -- Evita dos árbitros centrales en el mismo partido
    CONSTRAINT uq_referee_per_match UNIQUE (match_id, referee_id)     -- Evita que el mismo árbitro tenga dos roles en el mismo partido
);

-- 3. Crear Tabla de Evaluaciones de Rendimiento Arbitral (Uso Confidencial)
-- Reutilizada y enriquecida en el Sprint 5 (FP-103): a las columnas del diseño
-- base se le sumaron las cuatro competencias cualitativas (0-10) y su promedio.
-- Es la única tabla de evaluación arbitral (la app la mapea con la entidad
-- RefereeEvaluation). match_id y evaluator_id son UUID cross-service.
CREATE TABLE referee_performance_ratings (
    rating_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    referee_id UUID NOT NULL,
    match_id UUID,
    evaluator_id UUID, -- Comisario que emite el reporte (UUID cross-service)
    -- Cuatro competencias cualitativas (FP-103)
    game_control INT NOT NULL,
    rule_application INT NOT NULL,
    positioning INT NOT NULL,
    communication INT NOT NULL,
    overall_score NUMERIC(4,2) NOT NULL, -- Promedio de las cuatro competencias
    -- Métricas del diseño base
    physical_condition INT,
    conflicted_decisions INT NOT NULL DEFAULT 0,
    report_notes TEXT,
    data_tier data_classification NOT NULL DEFAULT 'CONFIDENTIAL',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_rating_match FOREIGN KEY (match_id) REFERENCES MATCHES (match_id) ON DELETE CASCADE,
    CONSTRAINT fk_rating_referee FOREIGN KEY (referee_id) REFERENCES referees (referee_id) ON DELETE CASCADE,
    CONSTRAINT chk_game_control CHECK (game_control BETWEEN 0 AND 10),
    CONSTRAINT chk_rule_application CHECK (rule_application BETWEEN 0 AND 10),
    CONSTRAINT chk_positioning CHECK (positioning BETWEEN 0 AND 10),
    CONSTRAINT chk_communication CHECK (communication BETWEEN 0 AND 10),
    CONSTRAINT chk_phys_condition CHECK (physical_condition BETWEEN 0 AND 100)
);


CREATE TABLE STADIUM (
    stadium_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    location VARCHAR(100) NOT NULL, -- Ciudad o localidad base de la infraestructura
    capacity INT NOT NULL DEFAULT 0,
    pitch_surface pitch_type NOT NULL DEFAULT 'NATURAL_GRASS',
    latitude NUMERIC(9,6),
    longitude NUMERIC(9,6),
    is_lights_available BOOLEAN NOT NULL DEFAULT TRUE, -- Habilitación para transmisiones nocturnas HD
    slug TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Restricciones de Integridad y Reglas de Negocio Físicas
    CONSTRAINT chk_stadium_capacity CHECK (capacity >= 0),
    CONSTRAINT chk_latitude_range CHECK (latitude BETWEEN -90.000000 AND 90.000000),
    CONSTRAINT chk_longitude_range CHECK (longitude BETWEEN -180.000000 AND 180.000000)
);

-- ===========================================================================
-- ÍNDICES DE RENDIMIENTO Y SEGURIDAD (TUNING Y AUDITORÍA)
-- ===========================================================================

-- Optimiza la carga del cuerpo arbitral cuando el Frontend abre la ficha del partido
CREATE INDEX idx_referee_assignments_match ON match_referee_assignments(match_id);

-- Optimiza las búsquedas del comité técnico para ver el historial de un árbitro
CREATE INDEX idx_referee_ratings_history ON referee_performance_ratings(referee_id);
-- Optimiza la búsqueda de árbitros internacionales activos para el API de torneos CAF
CREATE INDEX idx_referees_fifa_active ON referees(referee_id) WHERE is_fifa_badge = TRUE AND is_active = TRUE;
-- Optimiza los filtros de designación por Categoría y Ciudad para el panel de administración
CREATE INDEX idx_referees_geo_tier ON referees(referee_division, city);

-- Índice geoespacial compuesto para optimizar búsquedas por proximidad y filtros de ciudad
CREATE INDEX idx_stadium_geo_lookup ON STADIUM (latitude, longitude, location);

-- Índice parcial para agilizar la validación del backend NestJS al programar partidos nocturnos
CREATE INDEX idx_stadium_night_ready ON STADIUM (stadium_id) WHERE is_lights_available = TRUE;

-- Índice para optimizar los JOINs del backend NestJS al listar perfiles de equipos con su sede
CREATE INDEX idx_teams_home_stadium ON TEAMS (home_stadium_id) WHERE home_stadium_id IS NOT NULL;

-- Aplicar Row Level Security (RLS) para proteger las evaluaciones confidenciales
ALTER TABLE referee_performance_ratings ENABLE ROW LEVEL SECURITY;


-- ===========================================================================
-- MÓDULO DE ACADEMIAS DE FÚTBOL Y DETECCIÓN DE TALENTOS

-- ===========================================================================

-- 1. Crear Tabla Maestra de Academias
CREATE TABLE youth_academies (
    academy_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    federation_id UUID NOT NULL,
    parent_club_id UUID, -- NULL si es un centro de formación independiente
    name VARCHAR(150) NOT NULL,
    city VARCHAR(100) NOT NULL,
    founded_year INT,
    max_capacity INT NOT NULL DEFAULT 0,
    has_boarding_house BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Restricciones de Integridad
    CONSTRAINT fk_academy_federation FOREIGN KEY (federation_id) 
        REFERENCES GOVERNANCE_FEDERATION (federation_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_academy_parent_club FOREIGN KEY (parent_club_id) 
        REFERENCES TEAMS (team_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_academy_capacity CHECK (max_capacity >= 0),
    CONSTRAINT chk_academy_year CHECK (founded_year BETWEEN 1800 AND 2100)
);

-- 2. Crear Tabla Transaccional de Evaluaciones de Scouts
CREATE TABLE academy_scouting_ratings (
    rating_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL,
    infrastructure_score INT NOT NULL DEFAULT 50,
    coaching_staff_score INT NOT NULL DEFAULT 50,
    export_success_score INT NOT NULL DEFAULT 50,
    evaluation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_rating_academy FOREIGN KEY (academy_id) 
        REFERENCES youth_academies (academy_id) ON DELETE CASCADE,
    CONSTRAINT chk_infra_range CHECK (infrastructure_score BETWEEN 1 AND 100),
    CONSTRAINT chk_coaching_range CHECK (coaching_staff_score BETWEEN 1 AND 100),
    CONSTRAINT chk_export_range CHECK (export_success_score BETWEEN 1 AND 100)
);

-- ===========================================================================
-- ÍNDICES DE ALTO RENDIMIENTO (DB PERFORMANCE TUNING)
-- ===========================================================================

-- Acelera los filtros geográficos por País (Federación) y Ciudad en los buscadores del Frontend
CREATE INDEX idx_academies_geo_lookup ON youth_academies (federation_id, city);

-- Optimiza la unión para perfiles de clubes que cargan su propia academia asociada
CREATE INDEX idx_academies_club_parent ON youth_academies (parent_club_id) WHERE parent_club_id IS NOT NULL;

-- Optimiza las consultas de rankings para el panel analítico de Scouts
CREATE INDEX idx_scouting_ratings_latest ON academy_scouting_ratings (academy_id, evaluation_date DESC);

-- Índice para búsquedas rápidas (Ej: "Traer todos los jugadores egresados de la academia Génération Foot")
CREATE INDEX idx_player_academy_origin ON PLAYER (youth_academy_id) WHERE youth_academy_id IS NOT NULL;



-- ===========================================================================
-- PLANES DE SUSCRIPCION

-- ===========================================================================

-- 1. Eliminar tablas previas dependientes para evitar colisión de constraints
DROP TABLE IF EXISTS subscription_verifications CASCADE;
DROP TABLE IF EXISTS user_subscriptions CASCADE;
DROP TABLE IF EXISTS subscription_plans CASCADE;

-- 2. Crear la Nueva Tabla Maestra de Categorías
CREATE TABLE subscription_categories (
    category_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(30) NOT NULL UNIQUE,
    display_name VARCHAR(75) NOT NULL,
    ui_sort_order INT NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Crear la Tabla de Planes Vinculada a la Categoría
CREATE TABLE subscription_plans (
    plan_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID NOT NULL,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(50) NOT NULL,
    price_annual NUMERIC(6,2) NOT NULL,
    price_monthly NUMERIC(6,2) NOT NULL,
    requires_verification BOOLEAN NOT NULL DEFAULT FALSE,
    has_contact_access BOOLEAN NOT NULL DEFAULT FALSE,
    has_transfer_access BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_plan_category FOREIGN KEY (category_id) 
        REFERENCES subscription_categories(category_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_plan_price CHECK (price_annual >= 0.00)
);

-- ===========================================================================
-- ÍNDICES DE OPTIMIZACIÓN (FRONTEND RENDERING TUNING)
-- ===========================================================================

-- Acelera la carga agrupada de toda la pantalla de membresías ordenada por jerarquía de interfaz
CREATE INDEX idx_plans_by_category ON subscription_plans(category_id) WHERE is_active = TRUE;
CREATE INDEX idx_categories_sorting ON subscription_categories(ui_sort_order ASC) WHERE is_active = TRUE;


-- ===========================================================================
-- MÓDULO DE USUARIOS, ACCESOS Y AUDITORÍA DE PAGOS (FAS v2.6)
-- MOTOR: PostgreSQL v13+
-- ===========================================================================

-- 1. Crear Tabla Maestra de Usuarios
-- La autenticación la gestiona AWS Cognito (user pool). Esta tabla es el espejo
-- local del usuario: `cognito_sub` es el identificador estable del usuario en
-- Cognito (el claim `sub`), usado para enlazar el perfil con la identidad.
CREATE TABLE USERS (
    user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cognito_sub VARCHAR(128) NOT NULL UNIQUE, -- AWS Cognito user "sub" (identidad)
    email VARCHAR(150) NOT NULL UNIQUE,
    first_name VARCHAR(75) NOT NULL,
    last_name VARCHAR(75) NOT NULL,
    phone_number VARCHAR(20),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Crear Tabla Transaccional de Suscripciones (Usuarios vs Planes)
CREATE TABLE user_subscriptions (
    subscription_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    plan_id UUID NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING_APPROVAL',
    start_date TIMESTAMP WITH TIME ZONE NOT NULL,
    end_date TIMESTAMP WITH TIME ZONE NOT NULL,
    auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_sub_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans(plan_id) ON DELETE RESTRICT,
    CONSTRAINT chk_sub_dates CHECK (end_date > start_date),
    CONSTRAINT chk_sub_status CHECK (status IN ('PENDING_APPROVAL', 'ACTIVE', 'EXPIRED', 'CANCELLED'))
);

-- 3. Crear Tabla de Auditoría Financiera de Pagos
CREATE TABLE subscription_payments (
    payment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscription_id UUID NOT NULL,
    amount NUMERIC(8,2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'EUR',
    payment_gateway VARCHAR(50) NOT NULL,
    gateway_tx_id VARCHAR(150) NOT NULL UNIQUE,
    payment_status VARCHAR(20) NOT NULL,
    payment_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    invoice_url VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_payment_sub FOREIGN KEY (subscription_id) REFERENCES user_subscriptions(subscription_id) ON DELETE RESTRICT,
    CONSTRAINT chk_payment_amount CHECK (amount >= 0.00),
    CONSTRAINT chk_payment_status CHECK (payment_status IN ('SUCCESSFUL', 'FAILED', 'PENDING', 'REFUNDED'))
);

-- ===========================================================================
-- ÍNDICES DE RENDIMIENTO Y PROTECCIÓN (DB TUNING)
-- ===========================================================================

-- Optimiza los procesos de login del backend NestJS para validar accesos en microsegundos
-- (lookup por el sub de Cognito tras verificar el token del user pool).
CREATE INDEX idx_users_auth_lookup ON USERS(cognito_sub);
CREATE INDEX idx_user_subs_active ON user_subscriptions(user_id) WHERE status = 'ACTIVE';

-- Optimiza consultas financieras de reporte anual e histórico de facturación del usuario
CREATE INDEX idx_payments_lookup ON subscription_payments(subscription_id, payment_date DESC);

-- Activar Row Level Security (RLS) para proteger los datos financieros altamente sensibles
ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;
-- ===========================================================================
-- SUBMÓDULO SEGURIDAD: MODELO RBAC (ROLES, PERMISOS Y ASIGNACIONES)
-- MOTOR: PostgreSQL v13+
-- ARQUITECTO DE TECNOLOGÍA: ArchiFAS
-- ===========================================================================

-- 1. Crear Tabla Maestra de Roles
CREATE TABLE roles (
    role_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Crear Tabla Maestra de Permisos Granulares
CREATE TABLE permissions (
    permission_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(60) NOT NULL UNIQUE,
    module VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Crear Tabla de Rompimiento: Roles vs Permisos (Matriz de Acceso)
CREATE TABLE role_permissions (
    role_id UUID NOT NULL,
    permission_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE CASCADE,
    CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES permissions(permission_id) ON DELETE CASCADE
);

-- 4. Crear Tabla de Rompimiento: Usuarios vs Roles
CREATE TABLE user_roles (
    user_role_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    role_id UUID NOT NULL,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_ur_user FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_ur_role FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE RESTRICT,
    CONSTRAINT uq_user_role_composite UNIQUE (user_id, role_id) -- Evita duplicidad de asignación del mismo rol
);

-- ===========================================================================
-- ÍNDICES DE ALTO RENDIMIENTO (PERFORMANCE TUNING PARA MIDDLEWARE)
-- ===========================================================================

-- Optimiza la consulta masiva de validación de permisos durante el handshake del JWT
CREATE INDEX idx_role_permissions_lookup ON role_permissions(role_id);
CREATE INDEX idx_user_roles_lookup ON user_roles(user_id);


-- ===========================================================================
-- MÓDULO DE SINCRONIZACIÓN CON ENTIDADES (FAS PLATFORM v2.7 — Sprint 5)
-- MOTOR: PostgreSQL v13+
-- PROPÓSITO: alinear este esquema de referencia con las entidades TypeORM
--            implementadas en los microservicios durante el Sprint 5.
--            Todo es idempotente (IF NOT EXISTS) para poder re-ejecutarse.
-- NOTA: en cada microservicio las tablas viven en su propia base de datos
--       (fas_competitions, fas_teams, ...). Este archivo es el diseño canónico
--       consolidado de referencia, no un script por-servicio.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 0. Extensión de tipos enumerados
-- ---------------------------------------------------------------------------
-- MATCH_EVENTS ahora registra penaltis y autogoles (goleadores cuentan PENALTY).
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'PENALTY';
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'OWN_GOAL';
-- Los partidos pueden cancelarse.
ALTER TYPE match_status ADD VALUE IF NOT EXISTS 'CANCELLED';

-- ---------------------------------------------------------------------------
-- 1. COMPETITIONS — país (internacional = NULL) y logo  [FP-50 / FP-72]
-- ---------------------------------------------------------------------------
ALTER TABLE COMPETITIONS ADD COLUMN IF NOT EXISTS country_code VARCHAR(2);
ALTER TABLE COMPETITIONS ADD COLUMN IF NOT EXISTS logo_url VARCHAR(255);
COMMENT ON COLUMN COMPETITIONS.country_code IS 'ISO país; NULL = competición internacional (ej. CAF Champions League)';

-- ---------------------------------------------------------------------------
-- 2. STAGES — tipo de etapa, orden y plazas de ascenso/descenso  [FP-95 / FP-97]
--    La entidad usa sort_order / stage_type / promotion_spots / relegation_spots.
-- ---------------------------------------------------------------------------
ALTER TABLE STAGES ADD COLUMN IF NOT EXISTS stage_type VARCHAR(20) NOT NULL DEFAULT 'ROUND_ROBIN';
ALTER TABLE STAGES ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 1;
ALTER TABLE STAGES ADD COLUMN IF NOT EXISTS promotion_spots INT NOT NULL DEFAULT 0;
ALTER TABLE STAGES ADD COLUMN IF NOT EXISTS relegation_spots INT NOT NULL DEFAULT 0;
COMMENT ON COLUMN STAGES.stage_type IS 'ROUND_ROBIN | KNOCKOUT | GROUP';
COMMENT ON COLUMN STAGES.promotion_spots IS 'Plazas que ascienden / clasifican por grupo (usado por el formato híbrido)';

-- ---------------------------------------------------------------------------
-- 3. MATCHES — desempates de copa y asistencia  [FP-96]
--    La entidad usa kick_off / home_score / away_score / referee_id.
-- ---------------------------------------------------------------------------
ALTER TABLE MATCHES ADD COLUMN IF NOT EXISTS referee_id UUID;
ALTER TABLE MATCHES ADD COLUMN IF NOT EXISTS home_score_et INT;
ALTER TABLE MATCHES ADD COLUMN IF NOT EXISTS away_score_et INT;
ALTER TABLE MATCHES ADD COLUMN IF NOT EXISTS home_penalties INT;
ALTER TABLE MATCHES ADD COLUMN IF NOT EXISTS away_penalties INT;
ALTER TABLE MATCHES ADD COLUMN IF NOT EXISTS attendance INT;
COMMENT ON COLUMN MATCHES.home_score_et IS 'Goles local en tiempo extra';
COMMENT ON COLUMN MATCHES.home_penalties IS 'Goles local en tanda de penaltis';

-- ---------------------------------------------------------------------------
-- 4. bracket_ties — árbol de llaves de eliminatoria  [FP-96]
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bracket_ties (
    tie_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stage_id UUID NOT NULL,
    round INT NOT NULL,
    round_name VARCHAR(50),
    order_in_round INT NOT NULL,
    home_team_id UUID,
    away_team_id UUID,
    home_match_id UUID,
    legs INT NOT NULL DEFAULT 1,
    winner_team_id UUID,
    next_tie_id UUID,
    next_slot VARCHAR(10),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_tie_stage FOREIGN KEY (stage_id) REFERENCES STAGES (stage_id) ON DELETE CASCADE,
    CONSTRAINT fk_tie_next FOREIGN KEY (next_tie_id) REFERENCES bracket_ties (tie_id) ON DELETE SET NULL,
    CONSTRAINT chk_tie_next_slot CHECK (next_slot IN ('HOME', 'AWAY'))
);
CREATE INDEX IF NOT EXISTS idx_bracket_ties_stage ON bracket_ties(stage_id, round, order_in_round);

-- ---------------------------------------------------------------------------
-- 5. standings — tabla de posiciones precalculada por etapa
--    (entidad preexistente; faltaba en este esquema de referencia. FP-52 sólo
--     añadió la notificación en tiempo real, no la tabla.)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS standings (
    standing_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stage_id UUID NOT NULL,
    team_id UUID NOT NULL,
    played INT NOT NULL DEFAULT 0,
    won INT NOT NULL DEFAULT 0,
    drawn INT NOT NULL DEFAULT 0,
    lost INT NOT NULL DEFAULT 0,
    goals_for INT NOT NULL DEFAULT 0,
    goals_against INT NOT NULL DEFAULT 0,
    goal_difference INT NOT NULL DEFAULT 0,
    points INT NOT NULL DEFAULT 0,
    position INT,
    "group" VARCHAR(50),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_standing_stage FOREIGN KEY (stage_id) REFERENCES STAGES (stage_id) ON DELETE CASCADE,
    CONSTRAINT uq_standing_team_stage UNIQUE (stage_id, team_id)
);

-- ---------------------------------------------------------------------------
-- 6. match_lineups — participación por partido (alineación)
--    (entidad preexistente.) Solo modela quién jugó y en qué rol.
--    Nota de diseño: los minutos jugados NO viven aquí. Se registran una sola
--    vez por partido en player_match_statistic.minutes_played (Tabla 10). El
--    minuto de entrada/salida de una sustitución se deriva de match_events
--    (eventos SUBSTITUTION con su minute).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS match_lineups (
    lineup_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_id UUID NOT NULL,
    team_id UUID NOT NULL,
    player_id UUID,
    player_name VARCHAR(150),
    role VARCHAR(20) NOT NULL DEFAULT 'STARTER',
    shirt_number INT,
    is_captain BOOLEAN NOT NULL DEFAULT FALSE,
    is_goalkeeper BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_lineup_match FOREIGN KEY (match_id) REFERENCES MATCHES (match_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_match_lineups_match ON match_lineups(match_id);

-- ---------------------------------------------------------------------------
-- 7. team_match_statistic — alinear a la entidad implementada  [FP-117]
--    La entidad usa possession / shots_on_target / fouls y permite NULL.
-- ---------------------------------------------------------------------------
ALTER TABLE team_match_statistic ADD COLUMN IF NOT EXISTS possession INT;
ALTER TABLE team_match_statistic ADD COLUMN IF NOT EXISTS shots_on_target INT;
ALTER TABLE team_match_statistic ADD COLUMN IF NOT EXISTS fouls INT;
COMMENT ON COLUMN team_match_statistic.possession IS 'Posesión 0-100 (equivalente a possession_percentage del diseño v2.0)';

-- ---------------------------------------------------------------------------
-- 8. PLAYER / TEAMS — perfil ampliado  [FP-57 / FP-90]
-- ---------------------------------------------------------------------------
ALTER TABLE PLAYER ADD COLUMN IF NOT EXISTS image_key VARCHAR(512);
ALTER TABLE PLAYER ADD COLUMN IF NOT EXISTS market_value INT;
ALTER TABLE PLAYER ADD COLUMN IF NOT EXISTS is_captain BOOLEAN NOT NULL DEFAULT FALSE;
COMMENT ON COLUMN PLAYER.market_value IS 'Valor de mercado estimado en EUR';
COMMENT ON COLUMN PLAYER.is_captain IS 'Capitán de la selección nacional';

-- Contacto extraído del CV del jugador (FP-481 / ingesta OCR)
ALTER TABLE PLAYER ADD COLUMN IF NOT EXISTS email VARCHAR(150);
ALTER TABLE PLAYER ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
COMMENT ON COLUMN PLAYER.email IS 'Correo de contacto extraído del CV del jugador';
COMMENT ON COLUMN PLAYER.phone IS 'Teléfono de contacto extraído del CV del jugador';

ALTER TABLE TEAMS ADD COLUMN IF NOT EXISTS fifa_ranking INT;
COMMENT ON COLUMN TEAMS.fifa_ranking IS 'Posición en el ranking FIFA de la selección';

-- ---------------------------------------------------------------------------
-- 9. player_international_caps / player_achievements — perfil y squad
--    (entidades preexistentes; faltaban en este esquema de referencia. Las
--     consume el squad de selección de FP-90 y el perfil de jugador FP-57.)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS player_international_caps (
    cap_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL,
    team_id UUID NOT NULL,
    opponent_team_id UUID,
    date DATE,
    competition VARCHAR(150),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_cap_player FOREIGN KEY (player_id) REFERENCES PLAYER (player_id) ON DELETE CASCADE,
    CONSTRAINT fk_cap_team FOREIGN KEY (team_id) REFERENCES TEAMS (team_id) ON DELETE RESTRICT,
    CONSTRAINT fk_cap_opponent FOREIGN KEY (opponent_team_id) REFERENCES TEAMS (team_id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_caps_player ON player_international_caps(player_id);

CREATE TABLE IF NOT EXISTS player_achievements (
    achievement_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    achievement_year INT,
    team_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_ach_player FOREIGN KEY (player_id) REFERENCES PLAYER (player_id) ON DELETE CASCADE,
    CONSTRAINT fk_ach_team FOREIGN KEY (team_id) REFERENCES TEAMS (team_id) ON DELETE SET NULL
);

-- ---------------------------------------------------------------------------
-- 10. match_referee_assignments — reserva/publicación del cuerpo arbitral  [FP-102]
--     La entidad añade un estado RESTRICTED -> PUBLISHED y usa el rol MAIN.
-- ---------------------------------------------------------------------------
ALTER TABLE match_referee_assignments ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'RESTRICTED';
ALTER TABLE match_referee_assignments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
COMMENT ON COLUMN match_referee_assignments.status IS 'RESTRICTED (bajo reserva) | PUBLISHED (revelado horas antes del juego)';
-- La entidad admite el rol MAIN además de los del diseño v2.2.

-- ---------------------------------------------------------------------------
-- 11. Evaluación de desempeño arbitral  [FP-103]
--     Se REUTILIZA la tabla base referee_performance_ratings (Tabla 21), que fue
--     enriquecida arriba con las cuatro competencias cualitativas (0-10) y su
--     promedio, además de las columnas del diseño base (physical_condition,
--     conflicted_decisions, report_notes). No se crea una tabla nueva.
--     La aplicación mapea esta tabla con la entidad RefereeEvaluation.
-- ---------------------------------------------------------------------------
ALTER TABLE referee_performance_ratings ADD COLUMN IF NOT EXISTS evaluator_id UUID;
ALTER TABLE referee_performance_ratings ADD COLUMN IF NOT EXISTS game_control INT;
ALTER TABLE referee_performance_ratings ADD COLUMN IF NOT EXISTS rule_application INT;
ALTER TABLE referee_performance_ratings ADD COLUMN IF NOT EXISTS positioning INT;
ALTER TABLE referee_performance_ratings ADD COLUMN IF NOT EXISTS communication INT;
ALTER TABLE referee_performance_ratings ADD COLUMN IF NOT EXISTS overall_score NUMERIC(4,2);
ALTER TABLE referee_performance_ratings ADD COLUMN IF NOT EXISTS data_tier VARCHAR(20) NOT NULL DEFAULT 'CONFIDENTIAL';
ALTER TABLE referee_performance_ratings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS idx_referee_ratings_history ON referee_performance_ratings(referee_id);
-- Evaluaciones confidenciales: solo comité técnico (se refuerza además en el resolver).
ALTER TABLE referee_performance_ratings ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 12. Ingesta OCR — vinculación a entidades y salto de antivirus en carga masiva
-- ---------------------------------------------------------------------------
ALTER TABLE ingestion_documents ADD COLUMN IF NOT EXISTS target_entity_label TEXT;
ALTER TABLE ingestion_documents ADD COLUMN IF NOT EXISTS skip_av BOOLEAN NOT NULL DEFAULT FALSE;
