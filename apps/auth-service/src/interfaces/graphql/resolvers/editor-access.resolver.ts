import { UseGuards } from '@nestjs/common';
import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '@fas/shared';
import { UserAccessService } from '@application/services/user-access.service';
import { AuditService } from '@application/services/audit.service';
import { EditorScope, UserEditorAccessType } from '../types/access.type';
import { AuditLogPage } from '../types/audit-log.type';
import {
  AssignEditorScopeInput,
  RevokeEditorScopeInput,
} from '../inputs/assign-editor-scope.input';

interface Actor {
  sub: string;
  email?: string;
  role?: string;
}

@Resolver()
export class EditorAccessResolver {
  constructor(
    private readonly access: UserAccessService,
    private readonly audit: AuditService,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Query(() => UserEditorAccessType, { name: 'userEditorAccess' })
  async userEditorAccess(@Args('userId', { type: () => ID }) userId: string) {
    const [scopes, access] = await Promise.all([
      this.access.listScopes(userId),
      this.access.refreshUser(userId),
    ]);
    return {
      userId,
      email: access?.email,
      roles: access?.roles ?? [],
      scopes,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Query(() => UserEditorAccessType, { name: 'myEditorAccess' })
  async myEditorAccess(@CurrentUser() user: Actor) {
    const access = await this.access.refreshUser(
      // The access cache is keyed by Cognito sub; userId is resolved by the
      // service from that same cache when present. This query is intended for
      // the UI and does not grant any additional access.
      (await this.access.findByCognitoSub(user.sub))?.id ?? '',
    );
    if (!access || access.suspended) {
      // Fail closed: the UI must not infer editorial access from a token claim
      // or from a suspended account.
      return { userId: user.sub, roles: [], scopes: [] };
    }
    return {
      userId: access.userId,
      email: access.email,
      roles: access.roles,
      scopes: await this.access.listScopes(access.userId),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => EditorScope, { name: 'editorScopeAssign' })
  async assignScope(@Args('input') input: AssignEditorScopeInput, @CurrentUser() actor: Actor) {
    await this.access.assertCanAdministerUser(actor.sub, input.userId);
    // The global audit interceptor records this mutation once it succeeds;
    // RolesGuard records DENIED outcomes. Keeping a manual entry here would
    // duplicate the audit trail.
    return this.access.assignScope({
      userId: input.userId,
      scopeType: input.scopeType,
      countryCode: input.countryCode,
      competitionId: input.competitionId,
      assignedBy: actor.sub,
    });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => Boolean, { name: 'editorScopeRevoke' })
  async revokeScope(@Args('input') input: RevokeEditorScopeInput, @CurrentUser() actor: Actor) {
    await this.access.assertCanAdministerUser(actor.sub, input.userId);
    return this.access.revokeScope(input.scopeId, input.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'OPERATOR')
  @Query(() => AuditLogPage, { name: 'auditLogs' })
  async auditLogs(
    @Args('page', { type: () => Int, nullable: true, defaultValue: 1 }) page: number,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 50 }) limit: number,
    @Args('actorSub', { nullable: true }) actorSub?: string,
    @Args('action', { nullable: true }) action?: string,
    @Args('entityType', { nullable: true }) entityType?: string,
    @Args('entityId', { nullable: true }) entityId?: string,
    @Args('outcome', { nullable: true }) outcome?: 'SUCCESS' | 'DENIED' | 'ERROR',
    @Args('countryCode', { nullable: true }) countryCode?: string,
    @Args('competitionId', { type: () => ID, nullable: true }) competitionId?: string,
    @Args('from', { nullable: true }) from?: Date,
    @Args('to', { nullable: true }) to?: Date,
  ) {
    return this.audit.query({
      page: Math.max(1, page),
      limit: Math.min(200, Math.max(1, limit)),
      actorSub,
      action,
      entityType,
      entityId,
      outcome,
      countryCode,
      competitionId,
      from,
      to,
    });
  }
}
