import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { DateOnly } from '@fas/shared';

@ObjectType({ description: 'Football referee profile' })
export class RefereeType {
  @Field(() => ID)
  id!: string;

  @Field({
    nullable: true,
    description: 'National federation ID the referee belongs to (optional)',
  })
  federationId?: string;

  @Field({
    nullable: true,
    description: 'Cognito sub of the account linked to this profile (null if unclaimed)',
  })
  userId?: string;

  @Field({ description: 'Referee first name' })
  firstName!: string;

  @Field({ description: 'Referee last name' })
  lastName!: string;

  @Field(() => DateOnly, { description: 'Date of birth (YYYY-MM-DD)' })
  dateOfBirth!: string;

  @Field({ description: 'Badge type (FIFA_INTERNATIONAL, NATIONAL_A, NATIONAL_B)' })
  badgeType!: string;

  @Field({ description: 'Whether the referee is currently active' })
  isActive!: boolean;

  @Field({ description: 'Nationality code (3 chars)' })
  nationality!: string;

  @Field({ description: 'City of residence' })
  city!: string;

  @Field({ description: 'Whether the referee holds a FIFA badge' })
  isFifaBadge!: boolean;

  @Field(() => Int, { description: 'Referee division level (1-5)' })
  refereeDivision!: number;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
