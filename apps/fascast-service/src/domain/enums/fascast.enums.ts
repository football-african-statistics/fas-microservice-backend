import { registerEnumType } from '@nestjs/graphql';

/** Ciclo de publicación del pódcast y de sus episodios. */
export enum FascastStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

/**
 * Formato del episodio: cómo se cuenta. Independiente de la temática.
 * NEWS_ROUNDUP = resumen de jornada/semana.
 * ANALYSIS     = análisis táctico/estadístico.
 * INTERVIEW    = entrevista.
 * PREVIEW      = previa de partido/jornada.
 * DEBATE       = tertulia con varios participantes.
 * SPECIAL      = historia, reportajes y especiales.
 */
export enum FascastEpisodeFormat {
  NEWS_ROUNDUP = 'NEWS_ROUNDUP',
  ANALYSIS = 'ANALYSIS',
  INTERVIEW = 'INTERVIEW',
  PREVIEW = 'PREVIEW',
  DEBATE = 'DEBATE',
  SPECIAL = 'SPECIAL',
}

/** Temática del episodio: de qué habla. */
export enum FascastEpisodeCategory {
  GENERAL = 'GENERAL',
  CAF = 'CAF',
  NATIONAL_TEAMS = 'NATIONAL_TEAMS',
  CLUB_FOOTBALL = 'CLUB_FOOTBALL',
  TRANSFERS = 'TRANSFERS',
  WOMEN = 'WOMEN',
  YOUTH = 'YOUTH',
  STATISTICS = 'STATISTICS',
}

/** Idioma del audio/vídeo. La descripción y títulos pueden traducirse en el front. */
export enum FascastLanguage {
  ES = 'ES',
  EN = 'EN',
  FR = 'FR',
  PT = 'PT',
  AR = 'AR',
}

/** Tipo de archivo subido para un episodio. */
export enum FascastAssetKind {
  AUDIO = 'AUDIO',
  VIDEO = 'VIDEO',
  COVER = 'COVER',
}

/**
 * Entidad de la plataforma relacionada con el episodio (referencia opaca,
 * mismo patrón que news: cross-service UUID resuelto por el frontend).
 */
export enum FascastRelatedEntityType {
  COMPETITION = 'COMPETITION',
  TEAM = 'TEAM',
  MATCH = 'MATCH',
  COUNTRY = 'COUNTRY',
  PLAYER = 'PLAYER',
}

for (const [name, enumObj, description] of [
  ['FascastStatus', FascastStatus, 'Estado de publicación de FASCAST'],
  ['FascastEpisodeFormat', FascastEpisodeFormat, 'Formato narrativo del episodio'],
  ['FascastEpisodeCategory', FascastEpisodeCategory, 'Temática del episodio'],
  ['FascastLanguage', FascastLanguage, 'Idioma del episodio'],
  ['FascastAssetKind', FascastAssetKind, 'Tipo de archivo del episodio'],
  ['FascastRelatedEntityType', FascastRelatedEntityType, 'Entidad relacionada con el episodio'],
] as const) {
  registerEnumType(enumObj, { name, description });
}
