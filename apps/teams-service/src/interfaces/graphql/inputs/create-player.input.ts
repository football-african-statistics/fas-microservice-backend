import { InputType, Field, Int } from '@nestjs/graphql';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  IsBoolean,
  Length,
  Min,
  Max,
  IsEmail,
  Matches,
} from 'class-validator';

@InputType()
export class CreatePlayerInput {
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

  @Field()
  @IsString()
  position!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  teamId?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  shirtNumber?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  heightCm?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  weightKg?: number;

  @Field({ nullable: true, defaultValue: 'RIGHT' })
  @IsOptional()
  @IsString()
  preferredFoot?: string;

  @Field({ nullable: true, defaultValue: 'PUBLIC' })
  @IsOptional()
  @IsString()
  dataTier?: string;

  @Field(() => Int, { nullable: true, description: 'Estimated market value in EUR' })
  @IsOptional()
  @IsInt()
  @Min(0)
  marketValue?: number;

  @Field({ nullable: true, description: 'Whether the player is the national-team captain' })
  @IsOptional()
  @IsBoolean()
  isCaptain?: boolean;

  @Field({ nullable: true, description: 'Contact email address extracted from the player CV' })
  @IsOptional()
  @IsEmail()
  @Length(1, 150)
  email?: string;

  @Field({ nullable: true, description: 'Contact phone number extracted from the player CV' })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9 ().-]{6,20}$/, { message: 'phone must be a valid phone number' })
  @Length(1, 20)
  phone?: string;
}
