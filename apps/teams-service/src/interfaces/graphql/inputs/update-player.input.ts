import { InputType, Field, Int } from '@nestjs/graphql';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsInt,
  IsBoolean,
  Length,
  Min,
  Max,
} from 'class-validator';

@InputType()
export class UpdatePlayerInput {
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

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  position?: string;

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

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  preferredFoot?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  dataTier?: string;
}
