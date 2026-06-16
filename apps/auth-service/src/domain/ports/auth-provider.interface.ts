export interface SignUpResult {
  userSub: string;
  confirmed: boolean;
}

export interface AuthTokens {
  accessToken: string;
  idToken: string;
  refreshToken: string;
}

export interface SignInResult {
  mfaRequired: boolean;
  session?: string;
  accessToken?: string;
  idToken?: string;
  refreshToken?: string;
}

export const AUTH_PROVIDER = 'AUTH_PROVIDER';

export interface AuthProvider {
  signUp(email: string, password: string, phone: string, role: string): Promise<SignUpResult>;
  confirmSignUp(email: string, code: string): Promise<{ confirmed: boolean }>;
  signIn(email: string, password: string): Promise<SignInResult>;
  verifyMfa(email: string, code: string, session: string): Promise<AuthTokens>;
  setupMfa(accessToken: string): Promise<{ secretCode: string }>;
  verifyMfaSetup(accessToken: string, code: string): Promise<{ mfaEnabled: boolean }>;
  getPermissionsForRole(role: string): string[];
}
