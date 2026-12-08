import { ObjectType, Field, ID } from '@nestjs/graphql';
import { ConfederationType } from './confederation.type';
import { AssociationType } from './association.type';
import { CountryType } from './country.type';

@ObjectType({ description: 'National football federation (e.g. FECAFOOT, NFF)' })
export class FederationType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Federation name' })
  name!: string;

  @Field({ description: 'Federation code (e.g. FECAFOOT)' })
  code!: string;

  @Field(() => ConfederationType, { nullable: true, description: 'Parent confederation' })
  confederation?: ConfederationType;

  @Field(() => AssociationType, { nullable: true, description: 'Regional association' })
  association?: AssociationType;

  @Field(() => CountryType, { nullable: true, description: 'Country of the federation' })
  country?: CountryType;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Update date' })
  updatedAt!: Date;
}
