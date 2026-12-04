import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsArray, Length } from 'class-validator';

@InputType()
export class CreateCoachInput {
  @Field()
  @IsString()
  @Length(1, 75)
  firstName!: string;

  @Field()
  @IsString()
  @Length(1, 75)
  lastName!: string;

  @Field({ description: 'ISO date string' })
  @IsString()
  dateOfBirth!: string;

  @Field()
  @IsString()
  @Length(3, 3)
  nationality!: string;

  @Field(() => [String])
  @IsArray()
  languages!: string[];

  @Field()
  @IsString()
  licenseType!: string;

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
