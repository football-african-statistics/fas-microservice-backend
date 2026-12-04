import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';
import { DateOnly, PlayerPosition, PreferredFoot, DataClassification } from '@fas/shared';
import { PlayerInternationalCapType } from './player-international-cap.type';
import { PlayerAchievementType } from './player-achievement.type';
import { PlayerAttributeScoreType } from './player-attribute-score.type';

@ObjectType({ description: 'Football player entity' })
@Directive('@key(fields: "id")')
export class PlayerType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Player first name' })
  firstName!: string;

  @Field({ description: 'Player last name' })
  lastName!: string;

  @Field(() => DateOnly, { description: 'Date of birth (YYYY-MM-DD)' })
  dateOfBirth!: string;

  @Field({ description: 'Nationality code (3 chars)' })
  nationality!: string;

  @Field(() => PlayerPosition, { description: 'Playing position' })
  position!: PlayerPosition;

  @Field(() => Int, { nullable: true, description: 'Shirt number' })
  shirtNumber?: number;

  @Field(() => Int, { nullable: true, description: 'Height in cm' })
  heightCm?: number;

  @Field(() => Int, { nullable: true, description: 'Weight in kg' })
  weightKg?: number;

  @Field(() => PreferredFoot, { description: 'Preferred foot' })
  preferredFoot!: PreferredFoot;

  @Field({ nullable: true, description: 'S3 key of the profile image (permanent location)' })
  imageKey?: string;

  @Field({
    nullable: true,
    description: 'Short-lived presigned URL for the profile image (generated per query)',
  })
  imageUrl?: string;

  @Field({ nullable: true, description: 'Contact email address (from CV)' })
  email?: string;

  @Field({ nullable: true, description: 'Contact phone number (from CV)' })
  phone?: string;

  @Field(() => Int, { nullable: true, description: 'Estimated market value in EUR' })
  marketValue?: number;

  @Field({ description: 'Whether the player is the national-team captain' })
  isCaptain!: boolean;

  @Field({ description: 'Whether player is active' })
  isActive!: boolean;

  @Field(() => DataClassification, { description: 'Data tier classification' })
  dataTier!: DataClassification;

  @Field({ nullable: true, description: 'Team ID' })
  teamId?: string;

  @Field({
    nullable: true,
    description: 'Cognito sub of the account linked to this profile (null if unclaimed)',
  })
  userId?: string;

  @Field(() => [PlayerInternationalCapType], {
    nullable: true,
    description: 'International caps (from OCR CVs)',
  })
  internationalCaps?: PlayerInternationalCapType[];

  @Field(() => [PlayerAchievementType], {
    nullable: true,
    description: 'Achievements (from OCR CVs)',
  })
  achievements?: PlayerAchievementType[];

  @Field(() => [PlayerAttributeScoreType], {
    nullable: true,
    description: 'Attributes: technical scores + fitness/psyche/quality flags (from OCR CVs)',
  })
  attributeScores?: PlayerAttributeScoreType[];

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
