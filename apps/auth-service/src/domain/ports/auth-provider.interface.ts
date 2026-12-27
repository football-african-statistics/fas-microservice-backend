import { SignUpResult } from './interfaces/sign-up-result.interface';
import { SignInResult } from './interfaces/sign-in-result.interface';
import { SignInCredentials } from './interfaces/sign-in-credentials.interface';
import { AuthTokens } from './interfaces/auth-tokens.interface';
import { SignUpCredentials } from './interfaces/sign-up-credentials.interface';

export interface AdminCreateUserInput {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface AdminCreateUserResult {
  userSub: string;
}

export const AUTH_PROVIDER = 'AUTH_PROVIDER';

export interface AuthProvider {
  /** Admin: create a confirmed Cognito identity with a permanent password. */
  adminCreateUser(input: AdminCreateUserInput): Promise<AdminCreateUserResult>;
  /** Admin: set a new permanent password for an existing Cognito identity. */
  adminSetUserPassword(email: string, password: string): Promise<void>;
  signUp(credentials: SignUpCredentials): Promise<SignUpResult>;
  confirmSignUp(email: string, code: string): Promise<{ confirmed: boolean }>;
  signIn(credentials: SignInCredentials): Promise<SignInResult>;
  refreshTokens(refreshToken: string, username: string): Promise<AuthTokens>;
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
  /** Admin: permanently delete the Cognito identity so the email can sign up again. */
  deleteUser(username: string): Promise<void>;
  /** Admin: set the primary role claim after a role assignment change. */
  setPrimaryRole(username: string, roleCode: string): Promise<void>;
  /** Self-service: update the authenticated user's profile attributes. */
  updateUserAttributes(
    accessToken: string,
    attributes: { phone?: string; firstName?: string; lastName?: string },
  ): Promise<void>;
  /** Self-service: change the authenticated user's password. */
  changePassword(
    accessToken: string,
    previousPassword: string,
    proposedPassword: string,
  ): Promise<void>;
  /** Self-service: turn off software-token MFA for the authenticated user. */
  disableMfa(accessToken: string): Promise<void>;
  getPermissionsForRole(role: string): string[];
}
