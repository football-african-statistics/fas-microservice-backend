import {
  ForbiddenException,
  Inject,
  Injectable,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { AUTH_PROVIDER, AuthProvider } from '@domain/ports/auth-provider.interface';
import { USER_REPOSITORY, UserRepository } from '@domain/ports/user-repository.interface';
import { SignInCredentials } from '@domain/ports/interfaces';
import { Role } from '@domain/entities/user.entity';
import { SignUpInput } from '@interfaces/graphql/inputs/signup.input';
import { RbacService } from './rbac.service';
import { UserAccessService } from './user-access.service';
import { NotificationCleanupListener } from '../listeners/notification-cleanup.listener';
import { UserScopeType } from '@infrastructure/persistence/postgres/entities/user-scope.orm-entity';

const PRIVILEGED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'OPERATOR']);

interface Actor {
  sub?: string;
  email?: string;
  role?: string;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_PROVIDER) private readonly authProvider: AuthProvider,
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
    private readonly rbacService: RbacService,
    private readonly userAccessService: UserAccessService,
    @Optional()
    private readonly notificationCleanup?: NotificationCleanupListener,
  ) {}

  async signUp(input: SignUpInput) {
    const { email, role } = input;

    // Public sign-up can never choose a privileged role. Keep a clear error
    // for clients attempting it, while ignoring the field for normal callers.
    if (
      role &&
      ['SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'EDITOR_COUNTRY', 'EDITOR_LEAGUE'].includes(role)
    ) {
      throw new BadRequestException('Privileged roles cannot be self-assigned');
    }
    const result = await this.authProvider.signUp({ ...input, role: Role.PUBLIC });

    // An administrator may have pre-provisioned this email before the user
    // completed Cognito sign-up (pending placeholder). Reconcile that row
    // instead of creating a duplicate that would lose the assigned roles.
    const existing = await this.userRepository.findByEmail(email);
    if (existing) {
      await this.userRepository.updateCognitoSub(existing.id, result.userSub);
    } else {
      await this.userRepository.create(result.userSub, email, [Role.PUBLIC]);
    }
    return result;
  }

  confirmSignUp(email: string, code: string) {
    return this.authProvider.confirmSignUp(email, code);
  }

  async signIn(credentials: SignInCredentials) {
    const result = await this.authProvider.signIn(credentials);
    if (!result.mfaRequired && result.idToken) {
      await this.reconcilePendingUser(credentials.email, this.tokenSubject(result.idToken));
    }
    return result;
  }

  async verifyMfa(email: string, code: string, session: string) {
    const result = await this.authProvider.verifyMfa(email, code, session);
    if (result.idToken) {
      await this.reconcilePendingUser(email, this.tokenSubject(result.idToken));
    }
    return result;
  }

  private tokenSubject(idToken: string): string | undefined {
    try {
      const payload = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8'));
      return typeof payload.sub === 'string' ? payload.sub : undefined;
    } catch {
      return undefined;
    }
  }

  /** Link a pre-assigned account (pending_<...>) to its real Cognito sub. */
  private async reconcilePendingUser(email: string, cognitoSub?: string): Promise<void> {
    if (!cognitoSub) return;
    const bySub = await this.userRepository.findByCognitoSub(cognitoSub);
    if (bySub) return;
    const pending = await this.userRepository.findByEmail(email);
    if (pending && pending.cognitoSub.startsWith('pending_')) {
      await this.userRepository.updateCognitoSub(pending.id, cognitoSub);
    }
  }

  refreshTokens(refreshToken: string, username: string) {
    return this.authProvider.refreshTokens(refreshToken, username);
  }

  forgotPassword(email: string) {
    return this.authProvider.forgotPassword(email);
  }

  confirmForgotPassword(email: string, code: string, newPassword: string) {
    return this.authProvider.confirmForgotPassword(email, code, newPassword);
  }

  setupMfa(accessToken: string) {
    return this.authProvider.setupMfa(accessToken);
  }

  verifyMfaSetup(accessToken: string, code: string) {
    return this.authProvider.verifyMfaSetup(accessToken, code);
  }

  getPermissionsForRole(roleCode: string): Promise<string[]> {
    return this.rbacService.getPermissionsForRole(roleCode);
  }

  async getRolesWithPermissions() {
    return this.rbacService.getAllRolesWithPermissions();
  }

  async getRoles() {
    return this.rbacService.getAllRoles();
  }

  async getPermissions() {
    return this.rbacService.getAllPermissions();
  }

  async assignRoleByEmail(
    actor: Actor | undefined,
    email: string,
    roleCode: string,
    firstName?: string,
    lastName?: string,
    phone?: string,
    city?: string,
    country?: string,
  ): Promise<boolean> {
    await this.assertCanManageRole(actor, roleCode, email);
    if (!(await this.rbacService.findActiveRole(roleCode))) {
      throw new BadRequestException(`Unknown or inactive role: ${roleCode}`);
    }
    if (country !== undefined && country !== null && country !== '') {
      if (!/^[A-Za-z]{2}$/.test(country)) {
        throw new BadRequestException('Country must be an ISO alpha-2 code (e.g. CO)');
      }
      country = country.toUpperCase();
    }

    let user = await this.userRepository.findByEmail(email);

    if (!user) {
      // Create user without Cognito (will be linked later on first login)
      user = await this.userRepository.create(
        `pending_${Date.now()}`, // temporary cognitoSub until user logs in
        email,
        [roleCode as Role],
      );
    } else {
      // Add role to existing user
      const currentRoles = user.roles || [];
      if (!currentRoles.includes(roleCode as Role)) {
        await this.userRepository.updateRoles(user.id, [...currentRoles, roleCode as Role]);
      }
    }

    // Update profile fields if provided
    if (firstName || lastName || phone || city || country) {
      await this.userRepository.updateProfile?.(user.id, {
        firstName,
        lastName,
        phone,
        city,
        country,
      });
    }

    // New role assignments must be visible to all guards immediately; the
    // cache also carries editorial scopes.
    await this.userAccessService.invalidate(user.id);
    await this.syncPrimaryRole(email);
    return true;
  }

  /**
   * Admin/operator onboarding in one operation: creates the Cognito identity
   * with a permanent password, links the local user row, assigns the role and
   * (optionally) the editorial scope. Removes the public self-registration
   * step for accounts created from the admin panel.
   */
  async adminCreateUser(
    actor: Actor | undefined,
    input: {
      email: string;
      password: string;
      roleCode: string;
      firstName?: string;
      lastName?: string;
      phone?: string;
      scopeType?: UserScopeType;
      countryCode?: string;
      competitionId?: string;
    },
  ): Promise<{ id: string; email: string; roles: string[]; createdAt: Date; updatedAt: Date }> {
    await this.assertCanManageRole(actor, input.roleCode, input.email);
    if (!(await this.rbacService.findActiveRole(input.roleCode))) {
      throw new BadRequestException(`Unknown or inactive role: ${input.roleCode}`);
    }

    const scopeType = input.scopeType;
    if (scopeType) {
      const required = scopeType === UserScopeType.COUNTRY ? 'EDITOR_COUNTRY' : 'EDITOR_LEAGUE';
      if (input.roleCode !== required) {
        throw new BadRequestException(`Role must be ${required} to assign a ${scopeType} scope`);
      }
      if (scopeType === UserScopeType.COUNTRY && !/^[A-Za-z]{2}$/.test(input.countryCode ?? '')) {
        throw new BadRequestException('Country must be an ISO alpha-2 code');
      }
      if (scopeType === UserScopeType.LEAGUE && !input.competitionId) {
        throw new BadRequestException('competitionId is required for LEAGUE scope');
      }
    }

    if (await this.userRepository.findByEmail(input.email)) {
      throw new BadRequestException('A user with this email already exists');
    }

    const { userSub } = await this.authProvider.adminCreateUser({
      email: input.email,
      password: input.password,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
    });
    const user = await this.userRepository.create(userSub, input.email, [input.roleCode as Role]);
    await this.userAccessService.invalidate(user.id);

    if (scopeType) {
      await this.userAccessService.assignScope({
        userId: user.id,
        scopeType,
        countryCode: input.countryCode,
        competitionId: input.competitionId,
        assignedBy: actor!.sub!,
      });
    }

    await this.syncPrimaryRole(input.email);
    const created = await this.userRepository.findByEmail(input.email);
    return {
      id: created!.id,
      email: created!.email,
      roles: created!.roles as string[],
      createdAt: created!.createdAt,
      updatedAt: created!.updatedAt,
    };
  }

  /**
   * Edit an existing account from the admin panel: optional password, role
   * replacement (keeping scopes in sync) and optional editorial scope
   * replacement. Uses the same contract as adminCreateUser.
   */
  async adminUpdateUser(
    actor: Actor | undefined,
    input: {
      userId: string;
      password?: string;
      roleCode?: string;
      scopeType?: UserScopeType;
      countryCode?: string;
      competitionId?: string;
    },
  ): Promise<boolean> {
    await this.requireAdminAccess(actor);
    await this.userAccessService.assertCanAdministerUser(actor!.sub!, input.userId);

    const target = await this.userRepository.findById(input.userId);
    if (!target) throw new BadRequestException('User not found');

    if (input.roleCode) {
      await this.assertCanManageRole(actor, input.roleCode, target.email);
      if (!(await this.rbacService.findActiveRole(input.roleCode))) {
        throw new BadRequestException(`Unknown or inactive role: ${input.roleCode}`);
      }
      const roles = input.roleCode === 'PUBLIC' ? [Role.PUBLIC] : [input.roleCode as Role];
      await this.userRepository.updateRoles(target.id, roles);
      await this.userAccessService.removeScopesForRole(target.id, 'EDITOR_COUNTRY');
      await this.userAccessService.removeScopesForRole(target.id, 'EDITOR_LEAGUE');
      await this.userAccessService.invalidate(target.id);
      await this.syncPrimaryRole(target.email);
    }

    if (input.scopeType) {
      const required =
        input.scopeType === UserScopeType.COUNTRY ? 'EDITOR_COUNTRY' : 'EDITOR_LEAGUE';
      const currentRoles = (await this.userAccessService.refreshUser(target.id))?.roles ?? [];
      if (!currentRoles.includes(required)) {
        throw new BadRequestException(
          `Role must be ${required} to assign a ${input.scopeType} scope`,
        );
      }
      await this.userAccessService.replaceScope({
        userId: target.id,
        scopeType: input.scopeType,
        countryCode: input.countryCode,
        competitionId: input.competitionId,
        assignedBy: actor!.sub!,
      });
    }

    if (input.password) {
      await this.authProvider.adminSetUserPassword(target.email, input.password);
    }
    return true;
  }

  async removeRoleByEmail(
    actor: Actor | undefined,
    email: string,
    roleCode: string,
  ): Promise<boolean> {
    await this.assertCanManageRole(actor, roleCode, email);
    if (!(await this.rbacService.findActiveRole(roleCode))) {
      throw new BadRequestException(`Unknown or inactive role: ${roleCode}`);
    }

    const user = await this.userRepository.findByEmail(email);
    if (!user) return false;

    if (roleCode === Role.SUPER_ADMIN && user.roles.includes(Role.SUPER_ADMIN)) {
      const remaining = await this.userRepository.countByRole(Role.SUPER_ADMIN);
      if (remaining <= 1) {
        throw new ForbiddenException('The last SUPER_ADMIN cannot be removed');
      }
    }

    const updatedRoles = user.roles.filter((r) => r !== roleCode);
    if (updatedRoles.length === 0) {
      updatedRoles.push(Role.PUBLIC);
    }
    await this.userRepository.updateRoles(user.id, updatedRoles);
    if (roleCode === 'EDITOR_COUNTRY' || roleCode === 'EDITOR_LEAGUE') {
      await this.userAccessService.removeScopesForRole(user.id, roleCode);
    }
    await this.userAccessService.invalidate(user.id);
    await this.syncPrimaryRole(email);
    return true;
  }

  private async assertCanManageRole(
    actor: Actor | undefined,
    roleCode: string,
    targetEmail?: string,
  ): Promise<void> {
    if (!actor?.sub) {
      throw new ForbiddenException('Authenticated administrator required');
    }

    // Authorization comes from auth-service's own authoritative user/role
    // tables, never from the token claim supplied by the caller.
    const access = await this.userAccessService.resolveAccess(actor.sub);
    const roles = access?.roles ?? [];
    const isSuperAdmin = roles.includes('SUPER_ADMIN');
    const isAdmin = roles.includes('ADMIN');
    if (!isSuperAdmin && !isAdmin) {
      throw new ForbiddenException('Administrator role required');
    }
    if (PRIVILEGED_ROLES.has(roleCode) && !isSuperAdmin) {
      throw new ForbiddenException('Only SUPER_ADMIN can manage privileged roles');
    }
    if (targetEmail) {
      const target = await this.userRepository.findByEmail(targetEmail);
      this.assertNotSelf(access, actor, target);
      if (!isSuperAdmin && target?.roles.some((role) => PRIVILEGED_ROLES.has(role))) {
        throw new ForbiddenException('Only SUPER_ADMIN can manage privileged accounts');
      }
    }
  }

  /**
   * Self-administration checks must use the persisted user id, not the email
   * claim (which can differ from the authoritative account).
   *
   * The email fallback is only for legacy unit tests whose mocked access does
   * not expose a user id. In production, assertCanAdministerUser performs the
   * authoritative id comparison before any role/scope mutation.
   */
  private assertNotSelf(
    actorAccess: { userId?: string } | null | undefined,
    actor: Actor,
    target: { id?: string; email?: string } | null,
    message = 'Administrators cannot change their own roles',
  ): void {
    const sameUser = Boolean(actorAccess?.userId && target?.id && actorAccess.userId === target.id);
    const legacyMockEmailMatch = Boolean(
      !actorAccess?.userId &&
      actor.email &&
      target?.email &&
      actor.email.toLowerCase() === target.email.toLowerCase(),
    );
    if (sameUser || legacyMockEmailMatch) {
      throw new ForbiddenException(message);
    }
  }

  /**
   * Resolves whether the actor has administrative authority from the
   * auth-service snapshot. Used by account lifecycle operations.
   */
  private async requireAdminAccess(actor: Actor | undefined): Promise<{
    roles: string[];
    userId?: string;
    isSuperAdmin: boolean;
  }> {
    if (!actor?.sub) {
      throw new ForbiddenException('Authenticated administrator required');
    }
    const access = await this.userAccessService.resolveAccess(actor.sub);
    const roles = access?.roles ?? [];
    const isSuperAdmin = roles.includes('SUPER_ADMIN');
    if (!isSuperAdmin && !roles.includes('ADMIN')) {
      throw new ForbiddenException('Administrator role required');
    }
    return { roles, userId: access?.userId, isSuperAdmin };
  }

  private async syncPrimaryRole(email: string): Promise<void> {
    const user = await this.userRepository.findByEmail(email);
    if (!user) return;
    const precedence = ['SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'EDITOR_COUNTRY', 'EDITOR_LEAGUE'];
    const primary = precedence.find((role) => user.roles.includes(role as Role)) ?? user.roles[0];
    if (primary) {
      await this.authProvider.setPrimaryRole(email, primary).catch(() => undefined);
    }
  }

  /**
   * Logical removal: strip every role and editorial scope while preserving the
   * user row and its audit trail. The account becomes PUBLIC and cannot keep
   * privileged access after the cache is refreshed.
   */
  async removeUserAccess(actor: Actor | undefined, email: string): Promise<boolean> {
    const actorAccess = await this.requireAdminAccess(actor);
    const isSuperAdmin = actorAccess.isSuperAdmin;
    const user = await this.userRepository.findByEmail(email);
    if (!user) return false;

    this.assertNotSelf(actorAccess, actor!, user, 'Administrators cannot remove their own access');

    if (!isSuperAdmin && user.roles.some((role) => PRIVILEGED_ROLES.has(role))) {
      throw new ForbiddenException('Only SUPER_ADMIN can remove privileged accounts');
    }
    if (user.roles.includes(Role.SUPER_ADMIN)) {
      const remaining = await this.userRepository.countByRole(Role.SUPER_ADMIN);
      if (remaining <= 1) {
        throw new ForbiddenException('The last SUPER_ADMIN cannot be removed');
      }
    }

    await this.userRepository.removeAllRoles(user.id);
    await this.userAccessService.removeAllScopes(user.id);
    await this.userAccessService.invalidate(user.id);
    await this.syncPrimaryRole(email);
    return true;
  }

  /**
   * Permanently delete an account so the email can be registered again.
   * Cognito is deleted first; local roles/scopes are then purged and the
   * authorization cache is revoked. Audit history is retained by design.
   */
  async deleteUser(actor: Actor | undefined, email: string): Promise<boolean> {
    const actorAccess = await this.requireAdminAccess(actor);
    const isSuperAdmin = actorAccess.isSuperAdmin;
    const user = await this.userRepository.findByEmail(email);
    if (!user) return false;

    this.assertNotSelf(actorAccess, actor!, user, 'Administrators cannot delete their own account');

    if (!isSuperAdmin && user.roles.some((role) => PRIVILEGED_ROLES.has(role))) {
      throw new ForbiddenException('Only SUPER_ADMIN can delete privileged accounts');
    }
    if (user.roles.includes(Role.SUPER_ADMIN)) {
      const remaining = await this.userRepository.countByRole(Role.SUPER_ADMIN);
      if (remaining <= 1) {
        throw new ForbiddenException('The last SUPER_ADMIN cannot be deleted');
      }
    }

    // Pre-assigned accounts have no Cognito identity yet; they can be removed
    // locally without calling Cognito.
    if (!user.cognitoSub.startsWith('pending_')) {
      await this.authProvider.deleteUser(email);
    }
    await this.userAccessService.invalidate(user.id);
    await this.userAccessService.removeAllScopes(user.id);
    await this.notificationCleanup?.onAccountDeleted(user.id);
    await this.userRepository.deleteAccount(user.id);
    return true;
  }

  async userExistsByEmail(email: string): Promise<boolean> {
    const user = await this.userRepository.findByEmail(email);
    return !!user;
  }

  /**
   * Admin: disable (suspend) or enable (reactivate) a user account by email.
   * Delegates to the auth provider (Cognito). A suspended user cannot sign in.
   */
  async setUserSuspended(email: string, suspended: boolean, actor?: Actor): Promise<boolean> {
    const actorAccess = await this.requireAdminAccess(actor);
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new BadRequestException(`User ${email} not found`);
    }

    this.assertNotSelf(
      actorAccess,
      actor!,
      user,
      'Administrators cannot suspend their own account',
    );

    if (!actorAccess.isSuperAdmin && user.roles.some((role) => PRIVILEGED_ROLES.has(role))) {
      throw new ForbiddenException('Only SUPER_ADMIN can change privileged accounts');
    }
    if (suspended && user.roles.includes(Role.SUPER_ADMIN)) {
      const remaining = await this.userRepository.countByRole(Role.SUPER_ADMIN);
      if (remaining <= 1) {
        throw new ForbiddenException('The last SUPER_ADMIN cannot be suspended');
      }
    }
    await this.authProvider.setUserEnabled(email, !suspended);
    await this.userAccessService.setActive(user.id, !suspended);
    return true;
  }

  /** Self-service: update the authenticated user's Cognito profile attributes. */
  async updateMyProfile(
    accessToken: string,
    attributes: { phone?: string; firstName?: string; lastName?: string },
  ): Promise<boolean> {
    await this.authProvider.updateUserAttributes(accessToken, attributes);
    return true;
  }

  /** Self-service: change the authenticated user's password (requires current one). */
  async changePassword(
    accessToken: string,
    previousPassword: string,
    proposedPassword: string,
  ): Promise<boolean> {
    await this.authProvider.changePassword(accessToken, previousPassword, proposedPassword);
    return true;
  }

  /** Self-service: turn off software-token MFA for the authenticated user. */
  async disableMfa(accessToken: string): Promise<boolean> {
    await this.authProvider.disableMfa(accessToken);
    return true;
  }

  async listUsers(page: number, limit: number, role?: string, email?: string) {
    const result = await this.userRepository.findPaginated({ page, limit, role, email });
    return {
      items: result.items.map((u) => ({
        id: u.id,
        email: u.email,
        roles: u.roles,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
    };
  }
}
