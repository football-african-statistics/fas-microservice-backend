import { Resolver, Mutation, Query, Args, Int } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';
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
import { RefreshTokenInput } from '../inputs/refresh-token.input';
import { ForgotPasswordInput } from '../inputs/forgot-password.input';
import { ForgotPasswordConfirmInput } from '../inputs/confirm-forgot-password.input';
import { VerifyMfaInput } from '../inputs/verify-mfa.input';
import { SetupMfaInput } from '../inputs/setup-mfa.input';
import { VerifyMfaSetupInput } from '../inputs/verify-mfa-setup-input';
import { UpdateProfileInput } from '../inputs/update-profile.input';
import { ChangePasswordInput } from '../inputs/change-password.input';
import { AdminCreateUserInput } from '../inputs/admin-create-user.input';
import { AdminUpdateUserInput } from '../inputs/admin-update-user.input';
import { UserAccountType } from '../types/user.type';
import { PermissionsArgs } from '../inputs/args/permissions.args';
import { RoleType } from '../types/role.type';
import { PermissionType } from '../types/permission.type';
import { UsersResponse } from '../types/user.type';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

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

  @Mutation(() => AuthTokensResponse, {
    name: 'refreshToken',
    description: 'Exchange a valid Cognito refresh token for fresh access and id tokens.',
  })
  refreshToken(@Args('input') input: RefreshTokenInput): Promise<AuthTokensResponse> {
    return this.authService.refreshTokens(input.refreshToken, input.username ?? input.email);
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

  @Mutation(() => Boolean, {
    name: 'myProfileUpdate',
    description: "Update the authenticated user's profile (phone, first/last name).",
  })
  myProfileUpdate(@Args('input') input: UpdateProfileInput): Promise<boolean> {
    return this.authService.updateMyProfile(input.accessToken, {
      phone: input.phone,
      firstName: input.firstName,
      lastName: input.lastName,
    });
  }

  @Mutation(() => Boolean, {
    name: 'passwordChange',
    description: "Change the authenticated user's password (requires the current password).",
  })
  passwordChange(@Args('input') input: ChangePasswordInput): Promise<boolean> {
    return this.authService.changePassword(
      input.accessToken,
      input.previousPassword,
      input.newPassword,
    );
  }

  @Mutation(() => Boolean, {
    name: 'mfaDisable',
    description: 'Turn off software-token MFA for the authenticated user.',
  })
  mfaDisable(@Args('input') input: SetupMfaInput): Promise<boolean> {
    return this.authService.disableMfa(input.accessToken);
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

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => UserAccountType, {
    name: 'adminUserCreate',
    description:
      'Create a confirmed user with password, role and optional editorial scope in one step. Internal use.',
  })
  adminCreateUser(
    @Args('input') input: AdminCreateUserInput,
    @CurrentUser() actor?: { sub: string; email?: string; role?: string },
  ): Promise<UserAccountType> {
    return this.authService.adminCreateUser(actor, input);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => Boolean, {
    name: 'adminUserUpdate',
    description:
      'Edit an existing user: optional password, role and editorial scope. Internal use.',
  })
  adminUpdateUser(
    @Args('input') input: AdminUpdateUserInput,
    @CurrentUser() actor?: { sub: string; email?: string; role?: string },
  ): Promise<boolean> {
    return this.authService.adminUpdateUser(actor, input);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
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
    @CurrentUser() actor?: { sub: string; email?: string; role?: string },
  ): Promise<boolean> {
    return this.authService.assignRoleByEmail(
      actor,
      email,
      roleCode,
      firstName,
      lastName,
      phone,
      city,
      country,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => Boolean, {
    name: 'removeRoleByEmail',
    description: 'Remove a role from a user by email. Internal use.',
  })
  async removeRoleByEmail(
    @Args('email') email: string,
    @Args('roleCode') roleCode: string,
    @CurrentUser() actor?: { sub: string; email?: string; role?: string },
  ): Promise<boolean> {
    return this.authService.removeRoleByEmail(actor, email, roleCode);
  }

  @Query(() => Boolean, {
    name: 'userExistsByEmail',
    description: 'Check if a user exists by email.',
  })
  async userExistsByEmail(@Args('email') email: string): Promise<boolean> {
    return this.authService.userExistsByEmail(email);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => Boolean, {
    name: 'userSuspend',
    description:
      'Suspend (disable) a user account by email so it cannot sign in. Requires SUPER_ADMIN.',
  })
  async userSuspend(
    @Args('email') email: string,
    @CurrentUser() actor?: { sub: string; email?: string; role?: string },
  ): Promise<boolean> {
    return this.authService.setUserSuspended(email, true, actor);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => Boolean, {
    name: 'userReactivate',
    description:
      'Reactivate (enable) a previously suspended user account by email. Requires SUPER_ADMIN.',
  })
  async userReactivate(
    @Args('email') email: string,
    @CurrentUser() actor?: { sub: string; email?: string; role?: string },
  ): Promise<boolean> {
    return this.authService.setUserSuspended(email, false, actor);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => Boolean, {
    name: 'userAccessRemove',
    description:
      'Remove all roles/scopes from a user (logical access removal). The account remains for audit history.',
  })
  async userAccessRemove(
    @Args('email') email: string,
    @CurrentUser() actor?: { sub: string; email?: string; role?: string },
  ): Promise<boolean> {
    return this.authService.removeUserAccess(actor, email);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Mutation(() => Boolean, {
    name: 'userDelete',
    description:
      'Permanently delete an account from Cognito and remove local roles/scopes. The email can be registered again.',
  })
  async userDelete(
    @Args('email') email: string,
    @CurrentUser() actor?: { sub: string; email?: string; role?: string },
  ): Promise<boolean> {
    return this.authService.deleteUser(actor, email);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Query(() => UsersResponse, {
    name: 'users',
    description:
      'Paginated list of platform users, optionally filtered by role code or email. Requires SUPER_ADMIN or ADMIN.',
  })
  async users(
    @Args('page', { type: () => Int, nullable: true, defaultValue: 1 }) page: number,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 20 }) limit: number,
    @Args('role', { nullable: true }) role?: string,
    @Args('email', { nullable: true }) email?: string,
  ) {
    return this.authService.listUsers(page, limit, role, email);
  }
}
