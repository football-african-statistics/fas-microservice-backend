/**
 * Centralised cache-key conventions for the news feed.
 *
 * Only the PUBLIC feed (status = PUBLISHED) is cached: it is read on every page
 * load and is identical for all visitors. Drafts and editor views are never
 * cached. A short TTL bounds staleness; explicit invalidation on writes keeps
 * the feed fresh.
 */
export const NEWS_CACHE_TTL_SECONDS = 60;

/** Prefix for every news-list cache entry (used for bulk invalidation). */
export const NEWS_LIST_PREFIX = 'news:list';

/** Build the cache key for a published-feed listing. */
export function newsListKey(params: {
  category?: string;
  name?: string;
  page: number;
  limit: number;
}): string {
  const category = params.category ?? 'all';
  const name = params.name ? params.name.toLowerCase() : 'none';
  return `${NEWS_LIST_PREFIX}:${category}:${name}:${params.page}:${params.limit}`;
}

/** Glob to invalidate every cached news listing. */
export const NEWS_LIST_INVALIDATE_PATTERN = `${NEWS_LIST_PREFIX}:*`;
