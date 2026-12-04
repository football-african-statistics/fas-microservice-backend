import { Field, InputType } from '@nestjs/graphql';
import { IsString, IsOptional } from 'class-validator';

@InputType()
export class UpdateProfileInput {
  @Field({ description: 'Access token of the authenticated user' })
  @IsString()
  accessToken!: string;

  @Field({ nullable: true, description: 'Phone number in E.164 format' })
  @IsOptional()
  @IsString()
  phone?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  firstName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  lastName?: string;
}
