import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsUUID, IsString } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';

@ArgsType()
export class PlayersArgs extends PaginatedSearchArgs {
  @Field(() => ID, { nullable: true, description: 'Filter players by team (squad of a team)' })
  @IsOptional()
  @IsUUID()
  teamId?: string;

  @Field(() => String, {
    nullable: true,
    description: 'Filter by ISO 3166-1 alpha-3 nationality code (e.g. CMR)',
  })
  @IsOptional()
  @IsString()
  nationality?: string;

  @Field(() => String, {
    nullable: true,
    description: 'Filter by position: GOALKEEPER | DEFENDER | MIDFIELDER | FORWARD',
  })
  @IsOptional()
  @IsString()
  position?: string;
}
