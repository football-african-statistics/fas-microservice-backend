import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsOptional, Length } from 'class-validator';

@InputType()
export class CreateCoachTacticalAttributeInput {
  @Field()
  @IsString()
  @Length(1, 30)
  code!: string;

  @Field()
  @IsString()
  @Length(1, 100)
  displayName!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string;
}
