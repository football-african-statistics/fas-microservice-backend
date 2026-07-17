import { ObjectType, Field, ID } from '@nestjs/graphql';
import { ConfederationType } from './confederation.type';

@ObjectType({ description: 'National football federation (e.g. FECAFOOT, NFF)' })
export class FederationType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Federation name' })
  name!: string;

  @Field({ description: 'ISO country code (e.g. CMR, NGA)' })
  countryCode!: string;

  @Field(() => ConfederationType, { nullable: true, description: 'Parent confederation' })
  confederation?: ConfederationType;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Update date' })
  updatedAt!: Date;
}
