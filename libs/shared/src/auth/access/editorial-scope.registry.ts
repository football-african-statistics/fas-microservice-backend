import { Injectable } from '@nestjs/common';
import { ExecutionContext } from '@nestjs/common';
import { EditorialScopeResolver, ResolvedResourceScope } from './editorial-scope.interface';

/**
 * One resolver per service process. Each microservice registers its own
 * repository-backed resolver at startup; guards share this registry.
 */
@Injectable()
export class EditorialScopeRegistry {
  private resolver?: EditorialScopeResolver;

  register(resolver: EditorialScopeResolver): void {
    this.resolver = resolver;
  }

  supports(resource: string): boolean {
    return Boolean(this.resolver?.supports(resource));
  }

  resolve(
    resource: string,
    args: Record<string, unknown>,
    context: ExecutionContext,
  ): Promise<ResolvedResourceScope | null> {
    if (!this.resolver) return Promise.resolve(null);
    return this.resolver.resolve(resource, args, context);
  }
}
