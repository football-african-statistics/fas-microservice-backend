import { Inject, Injectable, BadRequestException } from '@nestjs/common';
import { AUTH_PROVIDER, AuthProvider } from '@domain/ports/auth-provider.interface';
import { USER_REPOSITORY, UserRepository } from '@domain/ports/user-repository.interface';
import { SignInCredentials } from '@domain/ports/interfaces';
import { Role } from '@domain/entities/user.entity';
import { SignUpInput } from '@interfaces/graphql/inputs/signup.input';
import { RbacService } from './rbac.service';

@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_PROVIDER) private readonly authProvider: AuthProvider,
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
    private readonly rbacService: RbacService,
  ) {}

  async signUp(input: SignUpInput) {
    const { role, email } = input;

    if (!Object.values(Role).includes(role as Role)) {
      throw new BadRequestException(
        `Invalid role: ${role}. Must be one of: ${Object.values(Role).join(', ')}`,
      );
    }
    const result = await this.authProvider.signUp(input);
    await this.userRepository.create(result.userSub, email, [role as Role]);
    return result;
  }

  confirmSignUp(email: string, code: string) {
    return this.authProvider.confirmSignUp(email, code);
  }

  signIn(credentials: SignInCredentials) {
    return this.authProvider.signIn(credentials);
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

  verifyMfa(email: string, code: string, session: string) {
    return this.authProvider.verifyMfa(email, code, session);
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
    email: string,
    roleCode: string,
    firstName?: string,
    lastName?: string,
    phone?: string,
    city?: string,
    country?: string,
  ): Promise<boolean> {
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

    return true;
  }

  async removeRoleByEmail(email: string, roleCode: string): Promise<boolean> {
    const user = await this.userRepository.findByEmail(email);
    if (!user) return false;

    const updatedRoles = user.roles.filter((r) => r !== roleCode);
    if (updatedRoles.length === 0) {
      updatedRoles.push(Role.PUBLIC);
    }
    await this.userRepository.updateRoles(user.id, updatedRoles);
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
  async setUserSuspended(email: string, suspended: boolean): Promise<boolean> {
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new BadRequestException(`User ${email} not found`);
    }
    await this.authProvider.setUserEnabled(email, !suspended);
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
