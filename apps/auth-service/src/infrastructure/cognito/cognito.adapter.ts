import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  InitiateAuthCommand,
  ConfirmSignUpCommand,
  RespondToAuthChallengeCommand,
  AssociateSoftwareTokenCommand,
  VerifySoftwareTokenCommand,
  SetUserMFAPreferenceCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  AuthFlowType,
  ChallengeNameType,
} from '@aws-sdk/client-cognito-identity-provider';
import { AuthProvider } from '../../domain/ports/auth-provider.interface';
import {
  SignUpResult,
  SignInResult,
  SignInCredentials,
  AuthTokens,
} from '../../domain/ports/interfaces';
import { SignUpCredentials } from '../../domain/ports/interfaces/sign-up-credentials.interface';

const PLAN_PERMISSIONS: Record<string, string[]> = {
  admin: ['*'],
  club: [
    'players:read',
    'players:contact',
    'transfers:read',
    'coaches:contact',
    'referees:contact',
    'academies:contact',
    'agents:contact',
  ],
  betting: [
    'players:read',
    'players:contact',
    'transfers:read',
    'coaches:contact',
    'referees:contact',
    'corners_cards:read',
  ],
  media: [
    'players:read',
    'players:contact',
    'transfers:read',
    'coaches:contact',
    'referees:contact',
    'academies:contact',
    'agents:contact',
  ],
  agent: [
    'players:read',
    'players:contact',
    'transfers:read',
    'coaches:contact',
    'academies:contact',
  ],
  scout: ['players:read', 'players:contact', 'transfers:read'],
  academy: ['standings:read', 'teams:read', 'coaches:read', 'referees:read'],
  referee: ['standings:read', 'teams:read', 'coaches:read', 'referees:read', 'agents:read'],
  coach: ['standings:read', 'teams:read', 'coaches:read', 'referees:read', 'agents:read'],
  player: ['standings:read', 'teams:read', 'coaches:read', 'referees:read', 'agents:read'],
  fan: ['standings:read', 'teams:read'],
};

@Injectable()
export class CognitoAdapter implements AuthProvider {
  private readonly client: CognitoIdentityProviderClient;
  private readonly clientId: string;
  private readonly clientSecret: string;

  constructor(private readonly config: ConfigService) {
    this.clientId = this.config.get<string>('cognito.clientId')!;
    this.clientSecret = this.config.get<string>('cognito.clientSecret')!;
    this.client = new CognitoIdentityProviderClient({
      region: this.config.get<string>('cognito.region'),
    });
  }

  private secretHash(username: string): string {
    return createHmac('sha256', this.clientSecret)
      .update(username + this.clientId)
      .digest('base64');
  }

  async signUp(credentials: SignUpCredentials): Promise<SignUpResult> {
    const { email, password, role, phone } = credentials;

    const result = await this.client.send(
      new SignUpCommand({
        ClientId: this.clientId,
        SecretHash: this.secretHash(email),
        Username: email,
        Password: password,
        UserAttributes: [
          { Name: 'email', Value: email },
          ...(phone ? [{ Name: 'phone_number', Value: phone }] : []),
          { Name: 'custom:role', Value: role },
        ],
      }),
    );
    return { userSub: result.UserSub!, confirmed: result.UserConfirmed ?? false };
  }

  async confirmSignUp(email: string, code: string): Promise<{ confirmed: boolean }> {
    await this.client.send(
      new ConfirmSignUpCommand({
        ClientId: this.clientId,
        SecretHash: this.secretHash(email),
        Username: email,
        ConfirmationCode: code,
      }),
    );
    return { confirmed: true };
  }

  async signIn({ email, password }: SignInCredentials): Promise<SignInResult> {
    const result = await this.client.send(
      new InitiateAuthCommand({
        ClientId: this.clientId,
        AuthFlow: AuthFlowType.USER_PASSWORD_AUTH,
        AuthParameters: {
          USERNAME: email,
          PASSWORD: password,
          SECRET_HASH: this.secretHash(email),
        },
      }),
    );

    if (result.ChallengeName === ChallengeNameType.SOFTWARE_TOKEN_MFA) {
      return { mfaRequired: true, session: result.Session };
    }

    if (!result.AuthenticationResult) throw new UnauthorizedException('Authentication failed');

    return {
      mfaRequired: false,
      accessToken: result.AuthenticationResult.AccessToken,
      idToken: result.AuthenticationResult.IdToken,
      refreshToken: result.AuthenticationResult.RefreshToken,
    };
  }

  async forgotPassword(email: string): Promise<{ delivered: boolean }> {
    await this.client.send(
      new ForgotPasswordCommand({
        ClientId: this.clientId,
        SecretHash: this.secretHash(email),
        Username: email,
      }),
    );
    return { delivered: true };
  }

  async confirmForgotPassword(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<{ confirmed: boolean }> {
    await this.client.send(
      new ConfirmForgotPasswordCommand({
        ClientId: this.clientId,
        SecretHash: this.secretHash(email),
        Username: email,
        ConfirmationCode: code,
        Password: newPassword,
      }),
    );
    return { confirmed: true };
  }

  async verifyMfa(email: string, code: string, session: string): Promise<AuthTokens> {
    const result = await this.client.send(
      new RespondToAuthChallengeCommand({
        ClientId: this.clientId,
        ChallengeName: ChallengeNameType.SOFTWARE_TOKEN_MFA,
        Session: session,
        ChallengeResponses: {
          USERNAME: email,
          SOFTWARE_TOKEN_MFA_CODE: code,
          SECRET_HASH: this.secretHash(email),
        },
      }),
    );

    if (!result.AuthenticationResult) throw new UnauthorizedException('MFA verification failed');

    return {
      accessToken: result.AuthenticationResult.AccessToken!,
      idToken: result.AuthenticationResult.IdToken!,
      refreshToken: result.AuthenticationResult.RefreshToken!,
    };
  }

  async setupMfa(accessToken: string): Promise<{ secretCode: string }> {
    const result = await this.client.send(
      new AssociateSoftwareTokenCommand({ AccessToken: accessToken }),
    );
    return { secretCode: result.SecretCode! };
  }

  async verifyMfaSetup(accessToken: string, code: string): Promise<{ mfaEnabled: boolean }> {
    await this.client.send(
      new VerifySoftwareTokenCommand({ AccessToken: accessToken, UserCode: code }),
    );
    await this.client.send(
      new SetUserMFAPreferenceCommand({
        AccessToken: accessToken,
        SoftwareTokenMfaSettings: { Enabled: true, PreferredMfa: true },
      }),
    );
    return { mfaEnabled: true };
  }

  getPermissionsForRole(role: string): string[] {
    return PLAN_PERMISSIONS[role] || PLAN_PERMISSIONS['fan'];
  }
}
