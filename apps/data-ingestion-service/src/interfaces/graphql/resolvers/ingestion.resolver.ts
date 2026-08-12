import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, CurrentUser } from '@fas/shared';

import { UploadDocumentCommand } from '@application/commands/upload-document.command';
import { ProcessDocumentCommand } from '@application/commands/process-document.command';
import { ReviewDocumentCommand } from '@application/commands/review-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { UploadResult } from '@interfaces/graphql/types/upload-result.type';
import { IngestionDocument } from '@interfaces/graphql/types/ingestion-document.type';
import { ReviewDocumentInput } from '@interfaces/graphql/inputs';
import { DocumentStatus, DocumentType } from '@domain/enums';
import { IngestionUploadInput } from '@interfaces/graphql/inputs/ingestion-upload.input';
import { IngestionProcessInput } from '@interfaces/graphql/inputs/process-document.input';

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
    description:
      'Upload a document for OCR processing. File as Data URI (data:<mime>;base64,<content>).',
  })
  async upload(
    @Args('ingestionUploadInput') ingestionUploadInput: IngestionUploadInput,
    @CurrentUser() user: { id: string },
  ) {
    return this.commandBus.execute(new UploadDocumentCommand({ ...ingestionUploadInput }, user.id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'ingestionProcess',
    description: 'Start OCR + LLM extraction for an uploaded document.',
  })
  async process(
    @Args('ingestionProcessInput') ingestionProcessInput: IngestionProcessInput,
  ): Promise<boolean> {
    await this.commandBus.execute(new ProcessDocumentCommand(ingestionProcessInput.documentId));
    return true;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'ingestionReview',
    description: 'Approve or reject extracted data. Requires SUPER_ADMIN.',
  })
  async review(
    @Args('input') input: ReviewDocumentInput,
    @CurrentUser() user: { email: string },
  ): Promise<boolean> {
    await this.commandBus.execute(
      new ReviewDocumentCommand(input.documentId, input.decision, user.email, input.notes),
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
    @Args('status', { type: () => DocumentStatus, nullable: true }) status?: DocumentStatus,
  ) {
    const where = status ? { status } : {};
    return this.docRepo.find({ where, order: { createdAt: 'DESC' }, take: 50 });
  }
}
