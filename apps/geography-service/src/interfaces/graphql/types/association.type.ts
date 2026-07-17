import { ObjectType, Field, ID } from '@nestjs/graphql';
import { ConfederationType } from './confederation.type';

@ObjectType({
  description: 'Regional football association within a confederation (e.g. UNAF, WAFU)',
})
export class AssociationType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Association name' })
  name!: string;

  @Field({ description: 'Association code (e.g. UNAF, WAFU_A)' })
  code!: string;

  @Field(() => ConfederationType, { nullable: true, description: 'Parent confederation' })
  confederation?: ConfederationType;

  @Field({ description: 'URL-friendly slug' })
  slug!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Update date' })
  updatedAt!: Date;

}
