import { FascastRelatedEntityType } from '@domain/enums';

export type ReconciliationStatus = 'VALID' | 'MISSING' | 'SERVICE_UNAVAILABLE' | 'UNSUPPORTED';

export interface ReconciliationResult {
  status: ReconciliationStatus;
  details?: string;
}

export interface EntityReferenceResolver {
  resolve(type: FascastRelatedEntityType, id: string): Promise<ReconciliationResult>;
}

/** GraphQL operation per supported cross-service entity. */
export const ENTITY_QUERIES: Record<FascastRelatedEntityType, string> = {
  [FascastRelatedEntityType.COMPETITION]: 'query($id: ID!) { competition(id: $id) { id } }',
  [FascastRelatedEntityType.TEAM]: 'query($id: ID!) { team(id: $id) { id } }',
  [FascastRelatedEntityType.MATCH]: 'query($id: ID!) { match(id: $id) { id } }',
  [FascastRelatedEntityType.COUNTRY]: 'query($id: ID!) { country(id: $id) { id } }',
  [FascastRelatedEntityType.PLAYER]: 'query($id: ID!) { player(id: $id) { id } }',
};

export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<any>;
}>;

/**
 * Resolves opaque FASCAST references against their owning services.
 *
 * The resolver is intentionally read-only. It never repairs or deletes an
 * episode; it only produces evidence for the audit table.
 */
export class GraphQlEntityReferenceResolver implements EntityReferenceResolver {
  constructor(
    private readonly endpoints: Partial<Record<FascastRelatedEntityType, string>>,
    private readonly fetchImpl: FetchLike = fetch,
    private readonly timeoutMs = 5000,
  ) {}

  async resolve(type: FascastRelatedEntityType, id: string): Promise<ReconciliationResult> {
    const endpoint = this.endpoints[type];
    if (!endpoint) {
      return { status: 'SERVICE_UNAVAILABLE', details: `No endpoint configured for ${type}` };
    }
    const query = ENTITY_QUERIES[type];
    if (!query) return { status: 'UNSUPPORTED', details: `Unsupported entity type ${type}` };

    try {
      const response = await this.fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables: { id } }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) {
        return {
          status: 'SERVICE_UNAVAILABLE',
          details: `HTTP ${response.status} from ${type} service`,
        };
      }
      const payload = await response.json();
      if (payload?.errors?.length) {
        return {
          status: 'SERVICE_UNAVAILABLE',
          details: payload.errors[0]?.message ?? 'GraphQL error',
        };
      }
      const field = Object.keys(payload?.data ?? {})[0];
      const entity = field ? payload.data[field] : null;
      return entity
        ? { status: 'VALID' }
        : { status: 'MISSING', details: `${type} ${id} does not exist` };
    } catch (error: any) {
      return {
        status: 'SERVICE_UNAVAILABLE',
        details: error?.name === 'TimeoutError' ? 'Request timed out' : error?.message,
      };
    }
  }
}
