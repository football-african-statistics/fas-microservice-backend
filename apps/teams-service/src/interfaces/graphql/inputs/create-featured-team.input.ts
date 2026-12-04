import { InputType, Field } from '@nestjs/graphql';
import { IsUUID, IsOptional, IsString } from 'class-validator';

@InputType()
export class CreateFeaturedTeamInput {
  @Field()
  @IsUUID()
  teamId!: string;

  @Field()
  @IsUUID()
  confederationId!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  featuredReason?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  startDate?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  endDate?: string;
}
