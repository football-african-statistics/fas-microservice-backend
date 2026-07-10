import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, IsArray, Length } from 'class-validator';

@InputType()
export class UpdateCoachInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 75)
  firstName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 75)
  lastName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  dateOfBirth?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  nationality?: string;

  @Field(() => [String], { nullable: true })
  @IsOptional()
  @IsArray()
  languages?: string[];

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  licenseType?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  currentTeamId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  contractUntil?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  assistantName?: string;
}
