import GraphQLJSON from 'graphql-type-json';
import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

@ObjectType({ description: 'Append-only audit event for editorial/admin actions' })
export class AuditLogType {
  @Field(() => ID)
  id!: string;

  @Field()
  actorSub!: string;

  @Field({ nullable: true })
  actorEmail?: string;

  @Field()
  actorRole!: string;

  @Field()
  action!: string;

  @Field()
  serviceName!: string;

  @Field({ nullable: true })
  entityType?: string;

  @Field({ nullable: true })
  entityId?: string;

  @Field({ nullable: true })
  countryCode?: string;

  @Field(() => ID, { nullable: true })
  competitionId?: string;

  @Field(() => GraphQLJSON, { nullable: true })
  payloadJson?: Record<string, unknown>;

  @Field()
  outcome!: string;

  @Field({ nullable: true })
  errorMessage?: string;

  @Field()
  createdAt!: Date;
}

@ObjectType({ description: 'Paginated audit log' })
export class AuditLogPage {
  @Field(() => [AuditLogType])
  items!: AuditLogType[];

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  limit!: number;
}
