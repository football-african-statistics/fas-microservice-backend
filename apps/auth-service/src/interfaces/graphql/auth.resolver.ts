import { Resolver, Mutation, Query, Args } from '@nestjs/graphql';
import { AuthService } from '../../application/services/auth.service';

import {
  SignUpResponse,
  ConfirmResponse,
  SignInResponse,
  AuthTokensResponse,
  MfaSetupResponse,
  MfaEnabledResponse,
} from './types/auth.types';
import { SignUpInput } from './inputs/signup.input';
import { ConfirmSignUpInput } from './inputs/confirm-signup.input';
import { SignInInput } from './inputs/signin.input';
import { VerifyMfaInput } from './inputs/verify-mfa.input';
import { SetupMfaInput } from './inputs/setup-mfa.input';
import { VerifyMfaSetupInput } from './inputs/verify-mfa-setup-input';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @Mutation(() => SignUpResponse)
  signUp(@Args('input') input: SignUpInput): Promise<SignUpResponse> {
    return this.authService.signUp(input);
  }

  @Mutation(() => ConfirmResponse)
  confirmSignUp(@Args('input') input: ConfirmSignUpInput): Promise<ConfirmResponse> {
    return this.authService.confirmSignUp(input.email, input.code);
  }

  @Mutation(() => SignInResponse)
  signIn(@Args('input') input: SignInInput): Promise<SignInResponse> {
    return this.authService.signIn(input);
  }

  @Mutation(() => AuthTokensResponse)
  verifyMfa(@Args('input') input: VerifyMfaInput): Promise<AuthTokensResponse> {
    return this.authService.verifyMfa(input.email, input.code, input.session);
  }

  @Mutation(() => MfaSetupResponse)
  setupMfa(@Args('input') input: SetupMfaInput): Promise<MfaSetupResponse> {
    return this.authService.setupMfa(input.accessToken);
  }

  @Mutation(() => MfaEnabledResponse)
  verifyMfaSetup(@Args('input') input: VerifyMfaSetupInput): Promise<MfaEnabledResponse> {
    return this.authService.verifyMfaSetup(input.accessToken, input.code);
  }

  @Query(() => [String])
  permissions(@Args('role') role: string): string[] {
    return this.authService.getPermissionsForRole(role);
  }
}
