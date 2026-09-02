import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Achievement/honor of a player (from OCR CVs)' })
export class PlayerAchievementType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Achievement title' })
  title!: string;

  @Field(() => Int, { nullable: true, description: 'Year achieved' })
  year?: number;

  @Field(() => ID, { nullable: true, description: 'Team where won (Team FK)' })
  teamId?: string;
}
