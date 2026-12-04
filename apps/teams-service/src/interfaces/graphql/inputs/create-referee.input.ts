import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsBoolean, IsInt, Length, Min, Max } from 'class-validator';

@InputType()
export class CreateRefereeInput {
  @Field({ nullable: true, description: 'National federation ID (optional for CAF/FIFA lists)' })
  @IsOptional()
  @IsUUID()
  federationId?: string;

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

  @Field({ description: 'FIFA_INTERNATIONAL | NATIONAL_A | NATIONAL_B' })
  @IsString()
  badgeType!: string;

  @Field()
  @IsString()
  @Length(3, 3)
  nationality!: string;

  @Field()
  @IsString()
  @Length(1, 100)
  city!: string;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  isFifaBadge?: boolean;

  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  refereeDivision?: number;
}
