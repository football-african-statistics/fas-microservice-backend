import { ObjectType, Field } from '@nestjs/graphql';

@ObjectType()
export class SignUpResponse {
  @Field()
  userSub!: string;

  @Field()
  confirmed!: boolean;
}

@ObjectType()
export class ConfirmResponse {
  @Field()
  confirmed!: boolean;
}

@ObjectType()
export class SignInResponse {
  @Field()
  mfaRequired!: boolean;

  @Field({ nullable: true })
  session?: string;

  @Field({ nullable: true })
  accessToken?: string;

  @Field({ nullable: true })
  idToken?: string;

  @Field({ nullable: true })
  refreshToken?: string;
}

@ObjectType()
export class AuthTokensResponse {
  @Field()
  accessToken!: string;

  @Field()
  idToken!: string;

  @Field()
  refreshToken!: string;
}

@ObjectType()
export class MfaSetupResponse {
  @Field()
  secretCode!: string;
}

@ObjectType()
export class MfaEnabledResponse {
  @Field()
  mfaEnabled!: boolean;
}
