import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { RbacService } from '../rbac/rbac.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import {
  EDITORIAL_SCOPE_KEY,
  EditorialScopeResolver,
  normalizeCountryCode,
  ResolvedResourceScope,
} from '../access/editorial-scope.interface';
import { isEditorialMutation } from '../access/editorial-operation.map';

/**
 * Authorizes editorial mutations after JwtAuthGuard/RolesGuard.
 *
 * - SUPER_ADMIN, ADMIN and OPERATOR may edit globally.
 * - EDITOR_COUNTRY needs an assignment for the resource's ISO country.
 * - EDITOR_LEAGUE needs an assignment for the resource's competition UUID.
 * - A resource with no server-resolvable scope is denied for scoped editors.
 *
 * The target scope is attached to the GraphQL request for the audit
 * interceptor, so the audit row records the same scope used to authorize.
 */
@Injectable()
export class EditorialScopeGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbacService: RbacService,
    private readonly resolver?: EditorialScopeResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const resource = this.reflector.getAllAndOverride<string>(EDITORIAL_SCOPE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const gql = GqlExecutionContext.create(context);
    const operationName = (gql as any).getInfo?.()?.fieldName as string | undefined;
    const resourceName = resource ?? operationName;
    if (!resourceName || !isEditorialMutation(resourceName)) return true;

    const user = this.getUser(context);
    if (!user?.sub) throw new ForbiddenException('Authenticated user required');

    const access = await this.rbacService.getUserAccess(user.sub);
    if (!access || access.suspended) {
      throw new ForbiddenException('User access is not provisioned or is suspended');
    }

    if (
      access.roles.includes('SUPER_ADMIN') ||
      access.roles.includes('ADMIN') ||
      access.roles.includes('OPERATOR')
    ) {
      return true;
    }

    const editorRoles = access.roles.filter(
      (role) => role === 'EDITOR_COUNTRY' || role === 'EDITOR_LEAGUE',
    );
    if (editorRoles.length === 0) {
      throw new ForbiddenException('This role cannot edit editorial data');
    }
    if (!this.resolver || !this.resolver.supports(resourceName)) {
      throw new ForbiddenException(`No editorial scope resolver is registered for ${resourceName}`);
    }

    const args = (gql.getArgs() ?? {}) as Record<string, unknown>;
    const target = await this.resolver.resolve(resourceName, args, context);
    if (!target) {
      throw new ForbiddenException(`Cannot resolve the scope of ${resourceName}`);
    }
    if (target.global) {
      throw new ForbiddenException('This resource is restricted to global operators');
    }

    const targets = [target, ...(target.additional ?? [])];
    const allowed = targets.every((item) =>
      editorRoles.some((role) => this.matchesScope(role, item, access.scopes)),
    );
    if (!allowed) {
      throw new ForbiddenException('This resource is outside your assigned editorial scope');
    }

    const req = gql.getContext()?.req;
    if (req) {
      req.editorialScope = {
        entityType: target.entityType ?? resourceName,
        entityId: target.entityId,
        countryCode: normalizeCountryCode(target.countryCode),
        competitionId: target.competitionId,
      } satisfies ResolvedResourceScope;
    }
    return true;
  }

  private matchesScope(
    role: string,
    target: ResolvedResourceScope,
    scopes: { scopeType: string; countryCode?: string; competitionId?: string }[],
  ): boolean {
    const countryCode = normalizeCountryCode(target.countryCode);
    const competitionId = target.competitionId;
    return role === 'EDITOR_COUNTRY'
      ? Boolean(
          countryCode &&
          scopes.some((s) => s.scopeType === 'COUNTRY' && s.countryCode === countryCode),
        )
      : Boolean(
          competitionId &&
          scopes.some((s) => s.scopeType === 'LEAGUE' && s.competitionId === competitionId),
        );
  }

  private getUser(context: ExecutionContext): JwtPayload {
    const ctx = GqlExecutionContext.create(context);
    return ctx.getContext().req?.user || context.switchToHttp().getRequest().user;
  }
}
