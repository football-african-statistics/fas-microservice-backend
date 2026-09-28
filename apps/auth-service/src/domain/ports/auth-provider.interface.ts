import { SignUpResult } from './interfaces/sign-up-result.interface';
import { SignInResult } from './interfaces/sign-in-result.interface';
import { SignInCredentials } from './interfaces/sign-in-credentials.interface';
import { AuthTokens } from './interfaces/auth-tokens.interface';
import { SignUpCredentials } from './interfaces/sign-up-credentials.interface';

export const AUTH_PROVIDER = 'AUTH_PROVIDER';

export interface AuthProvider {
  signUp(credentials: SignUpCredentials): Promise<SignUpResult>;
  confirmSignUp(email: string, code: string): Promise<{ confirmed: boolean }>;
  signIn(credentials: SignInCredentials): Promise<SignInResult>;
  forgotPassword(email: string): Promise<{ delivered: boolean }>;
  confirmForgotPassword(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<{ confirmed: boolean }>;
  verifyMfa(email: string, code: string, session: string): Promise<AuthTokens>;
  setupMfa(accessToken: string): Promise<{ secretCode: string }>;
  verifyMfaSetup(accessToken: string, code: string): Promise<{ mfaEnabled: boolean }>;
  /** Admin: enable/disable a user account by its Cognito username (email). */
  setUserEnabled(username: string, enabled: boolean): Promise<void>;
  getPermissionsForRole(role: string): string[];
}
