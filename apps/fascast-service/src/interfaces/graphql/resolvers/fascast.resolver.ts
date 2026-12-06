import { Resolver, Query, Args, Mutation, ID, ObjectType, Int } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  CurrentUser,
  JwtAuthGuard,
  Paginated,
  Roles,
  RolesGuard,
  buildPaginationMeta,
} from '@fas/shared';
import { FascastLanguage, FascastStatus } from '@domain/enums';
import {
  FascastEpisodeType,
  FascastPodcastType,
  FascastUploadTicketType,
} from '@interfaces/graphql/types/fascast.types';
import { FascastEpisodesArgs } from '@interfaces/graphql/args/fascast.args';
import { FascastPublicEpisodesArgs } from '@interfaces/graphql/args/fascast-public.args';
import {
  CreateEpisodeInput,
  CreatePodcastInput,
  RequestFascastUploadInput,
  UpdateEpisodeInput,
  UpdatePodcastInput,
} from '@interfaces/graphql/inputs/fascast.inputs';
import { CreatePodcastCommand } from '@application/commands/podcast/create-podcast.command';
import { UpdatePodcastCommand } from '@application/commands/podcast/update-podcast.command';
import { DeletePodcastCommand } from '@application/commands/podcast/delete-podcast.command';
import { CreateEpisodeCommand } from '@application/commands/episode/create-episode.command';
import { UpdateEpisodeCommand } from '@application/commands/episode/update-episode.command';
import { DeleteEpisodeCommand } from '@application/commands/episode/delete-episode.command';
import { RequestFascastUploadCommand } from '@application/commands/upload/request-fascast-upload.command';
import { ListPodcastsQuery } from '@application/queries/podcast/list-podcasts.query';
import { GetPodcastQuery } from '@application/queries/podcast/get-podcast.query';
import { ListEpisodesQuery } from '@application/queries/episode/list-episodes.query';
import { GetEpisodeQuery } from '@application/queries/episode/get-episode.query';
import { GetEpisodeByNumberQuery } from '@application/queries/episode/get-episode-by-number.query';

@ObjectType()
class FascastPodcastPage extends Paginated(FascastPodcastType) {}

@ObjectType()
class FascastEpisodePage extends Paginated(FascastEpisodeType) {}

/**
 * Resolución GraphQL delgada: delega toda la lógica en CommandBus/QueryBus.
 * Las consultas públicas fuerzan onlyPublished; las de administración exigen
 * JWT + SUPER_ADMIN/MEDIA.
 */
@Resolver()
export class FascastResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  // ─────────────── Queries públicas ───────────────

  @Query(() => FascastPodcastPage, {
    name: 'fascastPodcasts',
    description: 'Pódcasts PUBLICADOS de FASCAST (lectura pública).',
  })
  async podcasts(
    @Args('language', { type: () => FascastLanguage, nullable: true })
    language?: FascastLanguage,
  ) {
    const items = await this.queryBus.execute(new ListPodcastsQuery(undefined, language, true));
    return { items, meta: buildPaginationMeta(items.length, 1, 100) };
  }

  @Query(() => FascastPodcastType, {
    name: 'fascastPodcast',
    nullable: true,
    description: 'Pódcast publicado por ID.',
  })
  podcast(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetPodcastQuery(id, true));
  }

  @Query(() => FascastEpisodePage, {
    name: 'fascastEpisodes',
    description:
      'Episodios PUBLICADOS paginados. Filtros: pódcast, temporada, categoría, formato e idioma.',
  })
  async episodes(@Args() args: FascastPublicEpisodesArgs) {
    const { items, total } = await this.queryBus.execute(
      new ListEpisodesQuery({ ...args, onlyPublished: true }),
    );
    return { items, meta: buildPaginationMeta(total, args.page, args.limit) };
  }

  @Query(() => FascastEpisodeType, {
    name: 'fascastEpisode',
    nullable: true,
    description: 'Episodio publicado por ID.',
  })
  episode(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetEpisodeQuery(id, true));
  }

  @Query(() => FascastEpisodeType, {
    name: 'fascastEpisodeByNumber',
    nullable: true,
    description: 'Episodio publicado de un pódcast por su número.',
  })
  episodeByNumber(
    @Args('podcastId', { type: () => ID }) podcastId: string,
    @Args('number', { type: () => Int }) number: number,
  ) {
    return this.queryBus.execute(new GetEpisodeByNumberQuery(podcastId, number, true));
  }

  // ─────────────── Queries de administración (JWT) ───────────────

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Query(() => FascastPodcastPage, {
    name: 'fascastAdminPodcasts',
    description: 'Pódcasts en cualquier estado (panel de administración).',
  })
  async adminPodcasts(
    @Args('status', { type: () => FascastStatus, nullable: true }) status?: FascastStatus,
    @Args('language', { type: () => FascastLanguage, nullable: true })
    language?: FascastLanguage,
  ) {
    const items = await this.queryBus.execute(new ListPodcastsQuery(status, language));
    return { items, meta: buildPaginationMeta(items.length, 1, 100) };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Query(() => FascastEpisodePage, {
    name: 'fascastAdminEpisodes',
    description: 'Episodios en cualquier estado (panel de administración).',
  })
  async adminEpisodes(@Args() args: FascastEpisodesArgs) {
    const { items, total } = await this.queryBus.execute(new ListEpisodesQuery(args));
    return { items, meta: buildPaginationMeta(total, args.page, args.limit) };
  }

  // ─────────────── Mutaciones (SUPER_ADMIN / MEDIA) ───────────────

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => FascastPodcastType, { name: 'fascastPodcastCreate' })
  createPodcast(@Args('input') input: CreatePodcastInput, @CurrentUser() user: { sub?: string }) {
    return this.commandBus.execute(new CreatePodcastCommand(input, user?.sub));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => FascastPodcastType, { name: 'fascastPodcastUpdate' })
  updatePodcast(@Args('input') input: UpdatePodcastInput) {
    return this.commandBus.execute(new UpdatePodcastCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => Boolean, { name: 'fascastPodcastDelete' })
  deletePodcast(@Args('id', { type: () => ID }) id: string) {
    return this.commandBus.execute(new DeletePodcastCommand(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => FascastEpisodeType, { name: 'fascastEpisodeCreate' })
  createEpisode(@Args('input') input: CreateEpisodeInput, @CurrentUser() user: { sub?: string }) {
    return this.commandBus.execute(new CreateEpisodeCommand(input, user?.sub));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => FascastEpisodeType, { name: 'fascastEpisodeUpdate' })
  updateEpisode(@Args('input') input: UpdateEpisodeInput) {
    return this.commandBus.execute(new UpdateEpisodeCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => Boolean, { name: 'fascastEpisodeDelete' })
  deleteEpisode(@Args('id', { type: () => ID }) id: string) {
    return this.commandBus.execute(new DeleteEpisodeCommand(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'MEDIA')
  @Mutation(() => FascastUploadTicketType, {
    name: 'fascastRequestUpload',
    description:
      'Paso 1 de la subida: pide una URL presigned para audio, vídeo o portada. ' +
      'Después haz PUT del archivo y guarda la key con fascastEpisodeCreate/Update.',
  })
  requestUpload(@Args('input') input: RequestFascastUploadInput) {
    return this.commandBus.execute(
      new RequestFascastUploadCommand(input.kind, input.ownerId, input.filename, input.contentType),
    );
  }
}
