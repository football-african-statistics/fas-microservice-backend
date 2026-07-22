import { Inject, Injectable, BadRequestException } from '@nestjs/common';
import { AUTH_PROVIDER, AuthProvider } from '../../domain/ports/auth-provider.interface';
import { USER_REPOSITORY, UserRepository } from '../../domain/ports/user-repository.interface';
import { SignInCredentials } from '../../domain/ports/interfaces';
import { Role } from '../../domain/entities/user.entity';
import { SignUpInput } from '../../interfaces/graphql/inputs/signup.input';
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
}
