import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { SignUpCredentials } from '@domain/ports/interfaces/sign-up-credentials.interface';
import { UserType } from '../enums/user-type.enum';
import { Role } from '@fas/shared';

@InputType()
export class SignUpInput implements SignUpCredentials {
  @Field()
  @IsEmail()
  email!: string;

  @Field()
  @IsString()
  @MinLength(8)
  password!: string;

  @Field({ description: 'Phone number in E.164 format (e.g. +237612345678)', nullable: true })
  @IsString()
  @IsOptional()
  phone?: string;

  @Field({
    nullable: true,
    description: 'Ignored: public registration always creates PUBLIC accounts',
  })
  @IsOptional()
  role?: string = Role.PUBLIC;

  @Field(() => UserType)
  @IsEnum(UserType)
  userType!: UserType;
}
