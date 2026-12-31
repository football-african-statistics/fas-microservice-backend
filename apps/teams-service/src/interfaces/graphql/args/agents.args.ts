import { ArgsType, Field } from '@nestjs/graphql';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';
import { AGENT_LICENSE_STATUSES } from '@infrastructure/persistence/postgres/entities/agent.orm-entity';

@ArgsType()
export class AgentsArgs extends PaginatedSearchArgs {
  @Field({
    nullable: true,
    description: 'ISO 3166-1 alpha-2 country code where the agent is registered',
  })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  countryCode?: string;

  @Field({ nullable: true, description: 'Licence status: LICENSED, SUSPENDED, EXPIRED or PENDING' })
  @IsOptional()
  @IsString()
  @IsIn([...AGENT_LICENSE_STATUSES])
  licenseStatus?: string;

  @Field({ nullable: true, description: 'ISO 3166-1 alpha-2 nationality code' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  nationality?: string;
}
