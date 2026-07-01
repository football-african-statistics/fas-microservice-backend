export interface SignInResult {
  mfaRequired: boolean;
  session?: string;
  accessToken?: string;
  idToken?: string;
  refreshToken?: string;
}
