import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Licensed FIFA football agent' })
export class AgentType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Full name' })
  name!: string;

  @Field({ description: 'FIFA licence number' })
  licenseNumber!: string;

  @Field({ description: 'LICENSED, SUSPENDED, EXPIRED or PENDING' })
  licenseStatus!: string;

  @Field(() => String, { nullable: true, description: 'Agency or company' })
  company?: string | null;

  @Field({ description: 'Nationality ISO 3166-1 alpha-2 code' })
  nationality!: string;

  @Field({ description: 'Country where the agent is registered (ISO alpha-2)' })
  countryCode!: string;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

@ObjectType({
  description: 'Contact details for an agent (restricted to plans with contact access)',
})
export class AgentContactType {
  @Field(() => ID)
  agentId!: string;

  @Field(() => String, { nullable: true })
  email?: string | null;

  @Field(() => String, { nullable: true })
  phone?: string | null;
}
