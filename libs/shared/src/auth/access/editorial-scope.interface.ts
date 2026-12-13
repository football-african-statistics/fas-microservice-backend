import { ExecutionContext } from '@nestjs/common';
import { SetMetadata } from '@nestjs/common';

export const EDITORIAL_SCOPE_KEY = 'editorial_scope_resource';
export const EDITORIAL_SCOPE_RESOLVER = 'EDITORIAL_SCOPE_RESOLVER';

/** Resolved server-side ownership of the resource targeted by a mutation. */
export interface ResolvedResourceScope {
  entityType?: string;
  entityId?: string;
  countryCode?: string;
  competitionId?: string;
  /**
   * True when the resource has no country/league scope and must therefore be
   * restricted to global admins/operators (seasons, global catalogs, etc.).
   */
  global?: boolean;
  /** Additional targets that must also be inside the actor's scope (moves). */
  additional?: ResolvedResourceScope[];
}

export interface EditorialScopeResolver {
  /** Whether this service can resolve the given GraphQL operation. */
  supports(resource: string): boolean;
  resolve(
    resource: string,
    args: Record<string, unknown>,
    context: ExecutionContext,
  ): Promise<ResolvedResourceScope | null>;
}

/**
 * Optional explicit resource override for mutations whose GraphQL operation
 * name is not enough to identify the target entity. Most mutations are
 * resolved by operation name in EditorialScopeRegistry.
 */
export const RequireEditorialScope = (resource: string) =>
  SetMetadata(EDITORIAL_SCOPE_KEY, resource);

export const normalizeCountryCode = (value?: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const code = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : undefined;
};
