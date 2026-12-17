import { Injectable, CanActivate, ExecutionContext, Optional } from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { normalizeCountryCode, ResolvedResourceScope } from '../access/editorial-scope.interface';
import {
  ADMIN_ONLY_MUTATIONS,
  GLOBAL_ONLY_MUTATIONS,
  GLOBAL_RESOURCE_MUTATIONS,
  isEditorialMutation,
} from '../access/editorial-operation.map';
import { EditorialScopeGuard } from './editorial-scope.guard';
import { RbacService } from '../rbac/rbac.service';
import { EditorialScopeRegistry } from '../access/editorial-scope.registry';
import { AuditService } from '../../audit/audit.service';
import { sanitizeAuditValue } from '../../audit/audit.service';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Optional() private readonly rbacService?: RbacService,
    @Optional() private readonly scopeRegistry?: EditorialScopeRegistry,
    @Optional() private readonly moduleRef?: ModuleRef,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles) return true;

    const user = this.getUser(context);
    if (!user?.role) return false;

    const gql = GqlExecutionContext.create(context);
    const operationName = (gql as any).getInfo?.()?.fieldName as string | undefined;

    // Resolve the authoritative role set from auth-service's cache. Privileged
    // access always fails closed: a missing/expired cache entry or a Redis
    // outage can never be replaced by the potentially stale Cognito claim.
    const access = await this.loadAccess(user);
    if (access?.suspended) {
      this.auditDenial(context, operationName, 'Account is suspended');
      return false;
    }
    const effectiveRoles = access?.roles ?? [];
    const hasRole = (role: string) => effectiveRoles.includes(role);
    const admin = hasRole('ADMIN') || hasRole('SUPER_ADMIN');

    if (operationName && GLOBAL_ONLY_MUTATIONS.has(operationName)) {
      const allowed = admin || hasRole('OPERATOR');
      if (allowed) await this.attachResolvedScope(context, operationName);
      else this.auditDenial(context, operationName, 'Global administrator/operator role required');
      return allowed;
    }

    if (isEditorialMutation(operationName)) {
      // Defense in depth: a global-only operation must never reach scoped
      // authorization just because a service resolver lists it for entity
      // lookup/audit. Only admins/operators may execute it.
      if (GLOBAL_ONLY_MUTATIONS.has(operationName)) {
        const allowed = admin || hasRole('OPERATOR');
        if (allowed) await this.attachResolvedScope(context, operationName);
        else
          this.auditDenial(context, operationName, 'Global administrator/operator role required');
        return allowed;
      }
      const op: string = operationName;
      if (ADMIN_ONLY_MUTATIONS.has(op)) {
        // Account-linking operations may keep their legacy non-editorial
        // roles (e.g. CLUB_ADMIN) but must never be unlocked by a scoped
        // editor role just because they appear in the editorial map.
        const allowed =
          admin ||
          requiredRoles.some(
            (role) =>
              role !== 'EDITOR_COUNTRY' &&
              role !== 'EDITOR_LEAGUE' &&
              role !== 'OPERATOR' &&
              hasRole(role),
          );
        if (allowed) await this.attachResolvedScope(context, op);
        else
          this.auditDenial(context, op, 'Account-link operation requires an administrative role');
        return allowed;
      }
      if (admin || hasRole('OPERATOR')) {
        await this.attachResolvedScope(context, op);
        return true;
      }
      if (hasRole('EDITOR_COUNTRY') || hasRole('EDITOR_LEAGUE')) {
        if (GLOBAL_RESOURCE_MUTATIONS.has(op)) {
          this.auditDenial(context, op, 'Global editorial resource');
          return false;
        }
        if (!this.rbacService) return false;
        // Let the scope guard evaluate against the authoritative roles while
        // retaining the Cognito claim only as the requesting identity.
        const scopedUser = {
          ...user,
          role: hasRole('EDITOR_COUNTRY') ? 'EDITOR_COUNTRY' : 'EDITOR_LEAGUE',
        };
        const req = gql.getContext()?.req;
        if (req) req.user = scopedUser;
        try {
          return await new EditorialScopeGuard(
            this.reflector,
            this.rbacService,
            this.scopeRegistry,
          ).canActivate(context);
        } catch (error: any) {
          this.auditDenial(context, op, String(error?.message ?? error));
          throw error;
        }
      }
      // Preserve existing role-based writes (CLUB_ADMIN, MEDIA, ...). Scoped
      // editor roles are handled above; legacy roles keep their current
      // behaviour and are audited by the global interceptor.
      const allowed = requiredRoles.some((role) => hasRole(role));
      if (allowed) await this.attachResolvedScope(context, op);
      else this.auditDenial(context, op, 'Role not authorized for this operation');
      return allowed;
    }

    const allowed = admin || requiredRoles.some((role) => hasRole(role));
    if (!allowed) this.auditDenial(context, operationName, 'Role not authorized');
    return allowed;
  }

  private auditDenial(
    context: ExecutionContext,
    operationName: string | undefined,
    reason: string,
  ): void {
    const audit = this.moduleRef?.get(AuditService, { strict: false });
    if (!audit) return;
    const user = this.getUser(context);
    if (!user?.sub) return;
    const gql = GqlExecutionContext.create(context);
    const req = gql.getContext()?.req;
    const scope = req?.editorialScope ?? {};
    void audit.record({
      actorSub: user.sub,
      actorEmail: user.email,
      actorRole: user.role ?? 'UNKNOWN',
      action: operationName ?? 'unknown',
      serviceName: process.env.SERVICE_NAME ?? 'unknown',
      entityType: scope.entityType,
      entityId: scope.entityId,
      countryCode: scope.countryCode,
      competitionId: scope.competitionId,
      payload: sanitizeAuditValue(gql.getArgs() ?? {}) as Record<string, unknown>,
      outcome: 'DENIED',
      errorMessage: reason.slice(0, 1000),
    });
  }

  private async loadAccess(user: JwtPayload) {
    if (!this.rbacService || !user.sub) return null;
    return this.rbacService.getUserAccess(user.sub);
  }

  /**
   * Resolve and attach the authoritative entity scope for audit purposes.
   * Administrative/global roles are already authorized; a missing resolver
   * must not block them, but it must leave the audit entry without a scope.
   */
  private async attachResolvedScope(
    context: ExecutionContext,
    operationName: string,
  ): Promise<void> {
    if (!this.scopeRegistry?.supports(operationName)) return;
    const gql = GqlExecutionContext.create(context);
    const args = (gql.getArgs() ?? {}) as Record<string, unknown>;
    const target = await this.scopeRegistry.resolve(operationName, args, context).catch(() => null);
    const req = gql.getContext()?.req;
    if (!req || !target) return;
    const scope: ResolvedResourceScope = {
      entityType: target.entityType ?? operationName,
      entityId: target.entityId,
      countryCode: normalizeCountryCode(target.countryCode),
      competitionId: target.competitionId,
    };
    req.editorialScope = scope;
  }

  private getUser(context: ExecutionContext): JwtPayload {
    const ctx = GqlExecutionContext.create(context);
    return ctx.getContext().req?.user || context.switchToHttp().getRequest().user;
  }
}
