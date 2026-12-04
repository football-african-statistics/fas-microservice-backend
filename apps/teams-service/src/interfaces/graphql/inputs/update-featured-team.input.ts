import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateFeaturedTeamInput } from './create-featured-team.input';

@InputType()
export class UpdateFeaturedTeamInput extends PartialType(CreateFeaturedTeamInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
