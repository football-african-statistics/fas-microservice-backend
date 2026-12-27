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
  AdminDisableUserCommand,
  AdminEnableUserCommand,
  AdminDeleteUserCommand,
  AdminUpdateUserAttributesCommand,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  MessageActionType,
  UpdateUserAttributesCommand,
  ChangePasswordCommand,
  AuthFlowType,
  ChallengeNameType,
} from '@aws-sdk/client-cognito-identity-provider';
import {
  AdminCreateUserInput,
  AdminCreateUserResult,
  AuthProvider,
} from '@domain/ports/auth-provider.interface';
import {
  SignUpResult,
  SignInResult,
  SignInCredentials,
  AuthTokens,
} from '@domain/ports/interfaces';
import { SignUpCredentials } from '@domain/ports/interfaces/sign-up-credentials.interface';
import { getPermissionsForRole as resolveRolePermissions } from '@fas/shared';

@Injectable()
export class CognitoAdapter implements AuthProvider {
  private readonly client: CognitoIdentityProviderClient;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly userPoolId: string;

  constructor(private readonly config: ConfigService) {
    this.clientId = this.config.get<string>('cognito.clientId')!;
    this.clientSecret = this.config.get<string>('cognito.clientSecret')!;
    this.userPoolId = this.config.get<string>('cognito.userPoolId')!;
    this.client = new CognitoIdentityProviderClient({
      region: this.config.get<string>('cognito.region'),
    });
  }

  private secretHash(username: string): string {
    return createHmac('sha256', this.clientSecret)
      .update(username + this.clientId)
      .digest('base64');
  }

  async adminCreateUser(input: AdminCreateUserInput): Promise<AdminCreateUserResult> {
    const created = await this.client.send(
      new AdminCreateUserCommand({
        UserPoolId: this.userPoolId,
        Username: input.email,
        MessageAction: MessageActionType.SUPPRESS,
        UserAttributes: [
          { Name: 'email', Value: input.email },
          { Name: 'email_verified', Value: 'true' },
          ...(input.firstName ? [{ Name: 'given_name', Value: input.firstName }] : []),
          ...(input.lastName ? [{ Name: 'family_name', Value: input.lastName }] : []),
          ...(input.phone ? [{ Name: 'phone_number', Value: input.phone }] : []),
        ],
      }),
    );
    const userSub = created.User?.Attributes?.find((a) => a.Name === 'sub')?.Value;
    if (!userSub) throw new Error('Cognito did not return the new user sub');

    await this.client.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: this.userPoolId,
        Username: input.email,
        Password: input.password,
        Permanent: true,
      }),
    );
    return { userSub };
  }

  async adminSetUserPassword(email: string, password: string): Promise<void> {
    await this.client.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: this.userPoolId,
        Username: email,
        Password: password,
        Permanent: true,
      }),
    );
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

  async refreshTokens(refreshToken: string, username: string): Promise<AuthTokens> {
    try {
      const result = await this.client.send(
        new InitiateAuthCommand({
          ClientId: this.clientId,
          AuthFlow: AuthFlowType.REFRESH_TOKEN_AUTH,
          AuthParameters: {
            REFRESH_TOKEN: refreshToken,
            SECRET_HASH: this.secretHash(username),
          },
        }),
      );

      if (!result.AuthenticationResult) {
        throw new UnauthorizedException('Failed to refresh tokens');
      }

      return {
        accessToken: result.AuthenticationResult.AccessToken!,
        idToken: result.AuthenticationResult.IdToken!,
        refreshToken: result.AuthenticationResult.RefreshToken || refreshToken,
      };
    } catch (error: any) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException(error?.message || 'Invalid or expired refresh token');
    }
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

  /**
   * Admin enable/disable of a user account. A disabled user cannot sign in
   * until re-enabled. Username is the Cognito username (email in this pool).
   */
  async setUserEnabled(username: string, enabled: boolean): Promise<void> {
    await this.client.send(
      enabled
        ? new AdminEnableUserCommand({ UserPoolId: this.userPoolId, Username: username })
        : new AdminDisableUserCommand({ UserPoolId: this.userPoolId, Username: username }),
    );
  }

  async deleteUser(username: string): Promise<void> {
    await this.client.send(
      new AdminDeleteUserCommand({ UserPoolId: this.userPoolId, Username: username }),
    );
  }

  async setPrimaryRole(username: string, roleCode: string): Promise<void> {
    await this.client.send(
      new AdminUpdateUserAttributesCommand({
        UserPoolId: this.userPoolId,
        Username: username,
        UserAttributes: [{ Name: 'custom:role', Value: roleCode }],
      }),
    );
  }

  async updateUserAttributes(
    accessToken: string,
    attributes: { phone?: string; firstName?: string; lastName?: string },
  ): Promise<void> {
    const userAttributes = [
      ...(attributes.phone ? [{ Name: 'phone_number', Value: attributes.phone }] : []),
      ...(attributes.firstName ? [{ Name: 'given_name', Value: attributes.firstName }] : []),
      ...(attributes.lastName ? [{ Name: 'family_name', Value: attributes.lastName }] : []),
    ];
    if (userAttributes.length === 0) return;
    await this.client.send(
      new UpdateUserAttributesCommand({ AccessToken: accessToken, UserAttributes: userAttributes }),
    );
  }

  async changePassword(
    accessToken: string,
    previousPassword: string,
    proposedPassword: string,
  ): Promise<void> {
    await this.client.send(
      new ChangePasswordCommand({
        AccessToken: accessToken,
        PreviousPassword: previousPassword,
        ProposedPassword: proposedPassword,
      }),
    );
  }

  async disableMfa(accessToken: string): Promise<void> {
    await this.client.send(
      new SetUserMFAPreferenceCommand({
        AccessToken: accessToken,
        SoftwareTokenMfaSettings: { Enabled: false, PreferredMfa: false },
      }),
    );
  }

  getPermissionsForRole(role: string): string[] {
    return resolveRolePermissions(role);
  }
}
