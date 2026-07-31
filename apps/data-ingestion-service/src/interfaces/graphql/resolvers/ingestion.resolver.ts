import { Resolver, Query, Mutation, Args, ID, ObjectType, Field } from '@nestjs/graphql';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, CurrentUser } from '@fas/shared';
import { UploadDocumentCommand } from '@application/commands/upload-document.command';
import { ProcessDocumentCommand } from '@application/commands/process-document.command';
import { ReviewDocumentCommand } from '@application/commands/review-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import GraphQLJSON from 'graphql-type-json';

@ObjectType()
class UploadResult {
  @Field() documentId!: string;
  @Field() uploadUrl!: string;
  @Field() publicUrl!: string;
  @Field() status!: string;
}

@ObjectType()
class IngestionDocument {
  @Field() id!: string;
  @Field() documentType!: string;
  @Field() originalFilename!: string;
  @Field() status!: string;
  @Field({ nullable: true }) ocrRawText?: string;
  @Field(() => GraphQLJSON, { nullable: true }) extractedData?: Record<string, any>;
  @Field({ nullable: true }) errorMessage?: string;
  @Field({ nullable: true }) reviewedBy?: string;
  @Field({ nullable: true }) reviewNotes?: string;
  @Field() createdAt!: Date;
}

@Resolver()
export class IngestionResolver {
  constructor(
    private readonly commandBus: CommandBus,
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly docRepo: Repository<IngestionDocumentOrmEntity>,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => UploadResult, {
    name: 'ingestionUpload',
    description: 'Get presigned URL to upload a document for OCR processing.',
  })
  async upload(
    @Args('documentType', { description: 'PLAYER_CV | MATCH_SHEET | SQUAD_LIST' }) documentType: string,
    @Args('filename') filename: string,
    @Args('contentType') contentType: string,
    @CurrentUser() user: { email: string },
  ) {
    return this.commandBus.execute(new UploadDocumentCommand(documentType, filename, contentType, user.email));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'ingestionProcess',
    description: 'Start OCR + LLM extraction for an uploaded document.',
  })
  async process(@Args('documentId', { type: () => ID }) documentId: string): Promise<boolean> {
    await this.commandBus.execute(new ProcessDocumentCommand(documentId));
    return true;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'ingestionReview',
    description: 'Approve or reject extracted data. Requires SUPER_ADMIN.',
  })
  async review(
    @Args('documentId', { type: () => ID }) documentId: string,
    @Args('decision', { description: 'APPROVED or REJECTED' }) decision: string,
    @Args('notes', { nullable: true }) notes: string,
    @CurrentUser() user: { email: string },
  ): Promise<boolean> {
    await this.commandBus.execute(
      new ReviewDocumentCommand(documentId, decision as any, user.email, notes),
    );
    return true;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Query(() => IngestionDocument, {
    name: 'ingestionDocument',
    nullable: true,
    description: 'Get a document with its extraction status and data.',
  })
  async getDocument(@Args('id', { type: () => ID }) id: string) {
    return this.docRepo.findOne({ where: { id } });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Query(() => [IngestionDocument], {
    name: 'ingestionDocuments',
    description: 'List documents by status.',
  })
  async listDocuments(
    @Args('status', { nullable: true }) status?: string,
  ) {
    const where = status ? { status } : {};
    return this.docRepo.find({ where, order: { createdAt: 'DESC' }, take: 50 });
  }
}
