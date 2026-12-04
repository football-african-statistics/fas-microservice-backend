import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';

/**
 * Flattens the joined `attribute` catalog fields (code, displayName, category)
 * onto each attributeScore row so the GraphQL PlayerAttributeScoreType can
 * resolve them directly, without needing a dedicated field resolver.
 */
export function flattenAttributeScores(player: PlayerOrmEntity): void {
  const scores = player.attributeScores;
  if (!Array.isArray(scores)) return;

  for (const score of scores) {
    const attr = score.attribute;
    if (attr) {
      (score as unknown as Record<string, unknown>).code = attr.code;
      (score as unknown as Record<string, unknown>).displayName = attr.displayName;
      (score as unknown as Record<string, unknown>).category = attr.category;
    }
  }
}
