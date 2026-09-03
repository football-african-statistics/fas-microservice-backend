import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsUUID } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';

@ArgsType()
export class PlayersArgs extends PaginatedSearchArgs {
  @Field(() => ID, { nullable: true, description: 'Filter players by team (squad of a team)' })
  @IsOptional()
  @IsUUID()
  teamId?: string;
}
