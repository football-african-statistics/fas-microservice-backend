import { Resolver, Mutation, Query, Args } from '@nestjs/graphql';
import { AuthService } from '@application/services/auth.service';

import {
  SignUpResponse,
  ConfirmResponse,
  SignInResponse,
  AuthTokensResponse,
  MfaSetupResponse,
  MfaEnabledResponse,
} from '../types/auth.types';
import { SignUpInput } from '../inputs/signup.input';
import { ConfirmSignUpInput } from '../inputs/confirm-signup.input';
import { SignInInput } from '../inputs/signin.input';
import { ForgotPasswordInput } from '../inputs/forgot-password.input';
import { ForgotPasswordConfirmInput } from '../inputs/confirm-forgot-password.input';
import { VerifyMfaInput } from '../inputs/verify-mfa.input';
import { SetupMfaInput } from '../inputs/setup-mfa.input';
import { VerifyMfaSetupInput } from '../inputs/verify-mfa-setup-input';
import { PermissionsArgs } from '../inputs/args/permissions.args';
import { RoleType } from '../types/role.type';
import { PermissionType } from '../types/permission.type';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) { }

  @Mutation(() => SignUpResponse)
  signUp(@Args('input') input: SignUpInput): Promise<SignUpResponse> {
    return this.authService.signUp(input);
  }

  @Mutation(() => ConfirmResponse, { name: 'signUpConfirm' })
  confirmSignUp(@Args('input') input: ConfirmSignUpInput): Promise<ConfirmResponse> {
    return this.authService.confirmSignUp(input.email, input.code);
  }

  @Mutation(() => SignInResponse, { name: 'signIn' })
  signIn(@Args('input') input: SignInInput): Promise<SignInResponse> {
    return this.authService.signIn(input);
  }

  @Mutation(() => ConfirmResponse, { name: 'forgotPassword' })
  forgotPassword(@Args('input') input: ForgotPasswordInput): Promise<ConfirmResponse> {
    return this.authService
      .forgotPassword(input.email)
      .then(({ delivered }) => ({ confirmed: delivered }));
  }

  @Mutation(() => ConfirmResponse, { name: 'forgotPasswordConfirm' })
  confirmForgotPassword(
    @Args('input') input: ForgotPasswordConfirmInput,
  ): Promise<ConfirmResponse> {
    return this.authService.confirmForgotPassword(input.email, input.code, input.newPassword);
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

  @Query(() => [String], {
    name: 'rolePermissions',
    description: 'Get permission codes for a specific role',
  })
  async rolePermissions(@Args() { roleCode }: PermissionsArgs): Promise<string[]> {
    return this.authService.getPermissionsForRole(roleCode || 'PUBLIC');
  }

  @Query(() => [RoleType], {
    name: 'roles',
    description: 'Get all active roles',
  })
  async roles(): Promise<RoleType[]> {
    return this.authService.getRoles();
  }

  @Query(() => [PermissionType], {
    name: 'permissions',
    description: 'Get all available permissions in the system',
  })
  async permissions(): Promise<PermissionType[]> {
    return this.authService.getPermissions();
  }

  @Mutation(() => Boolean, {
    name: 'assignRoleByEmail',
    description: 'Assign a role to a user by email. Creates user if not exists. Internal use.',
  })
  async assignRoleByEmail(
    @Args('email') email: string,
    @Args('roleCode') roleCode: string,
    @Args('firstName', { nullable: true }) firstName?: string,
    @Args('lastName', { nullable: true }) lastName?: string,
    @Args('phone', { nullable: true }) phone?: string,
    @Args('city', { nullable: true }) city?: string,
    @Args('country', { nullable: true }) country?: string,
  ): Promise<boolean> {
    return this.authService.assignRoleByEmail(email, roleCode, firstName, lastName, phone, city, country);
  }

  @Mutation(() => Boolean, {
    name: 'removeRoleByEmail',
    description: 'Remove a role from a user by email. Internal use.',
  })
  async removeRoleByEmail(
    @Args('email') email: string,
    @Args('roleCode') roleCode: string,
  ): Promise<boolean> {
    return this.authService.removeRoleByEmail(email, roleCode);
  }

  @Query(() => Boolean, {
    name: 'userExistsByEmail',
    description: 'Check if a user exists by email.',
  })
  async userExistsByEmail(@Args('email') email: string): Promise<boolean> {
    return this.authService.userExistsByEmail(email);
  }
}
