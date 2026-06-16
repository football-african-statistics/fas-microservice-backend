import { Inject, Injectable } from '@nestjs/common';
import { AUTH_PROVIDER, AuthProvider } from '../../domain/ports/auth-provider.interface';

@Injectable()
export class AuthService {
  constructor(@Inject(AUTH_PROVIDER) private readonly authProvider: AuthProvider) {}

  signUp(email: string, password: string, role: string) {
    return this.authProvider.signUp(email, password, role);
  }

  confirmSignUp(email: string, code: string) {
    return this.authProvider.confirmSignUp(email, code);
  }

  signIn(email: string, password: string) {
    return this.authProvider.signIn(email, password);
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

  getPermissionsForRole(role: string) {
    return this.authProvider.getPermissionsForRole(role);
  }
}
