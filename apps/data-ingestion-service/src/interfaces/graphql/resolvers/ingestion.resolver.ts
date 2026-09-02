import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UseGuards, Logger } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, CurrentUser, MediaService } from '@fas/shared';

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
  private readonly logger = new Logger(IngestionResolver.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly mediaService: MediaService,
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
      new ReviewDocumentCommand(
        input.documentId,
        input.decision,
        user.email,
        input.notes,
        input.correctedData,
        input.resolvedReferences,
      ),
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
    const doc = await this.docRepo.findOne({ where: { id } });
    return doc ? this.withSignedImageUrls(doc) : null;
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
    const docs = await this.docRepo.find({ where, order: { createdAt: 'DESC' }, take: 50 });
    return Promise.all(docs.map((d) => this.withSignedImageUrls(d)));
  }

  /**
   * Generate short-lived presigned URLs for the document's image keys on the
   * fly. The bucket is private, so persisted URLs would return 403 — signed
   * URLs are generated per-query and expire (default 1h), never stored.
   */
  private async withSignedImageUrls(
    doc: IngestionDocumentOrmEntity,
  ): Promise<IngestionDocumentOrmEntity> {
    const data = doc.extractedData;
    if (!data) return doc;

    const keys: string[] = Array.isArray(data.imageKeys) ? data.imageKeys : [];
    if (keys.length === 0) return doc;

    const imageUrls = await Promise.all(
      keys.map((key) => this.mediaService.getReadUrl(key, 3600).catch(() => null)),
    );

    // Return a shallow copy with signed URLs added (do NOT persist these).
    doc.extractedData = { ...data, imageUrls: imageUrls.filter(Boolean) };
    return doc;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'ingestionDocumentDelete',
    description: 'Delete an ingestion document and its associated S3 files.',
  })
  async deleteDocument(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    const doc = await this.docRepo.findOne({ where: { id } });
    if (!doc) return false;

    const pathsToInvalidate: string[] = [];

    // Delete original file from S3
    if (doc.s3Key) {
      try {
        await this.mediaService.delete(doc.s3Key);
        pathsToInvalidate.push(`/${doc.s3Key}`);
      } catch (err: any) {
        this.logger.warn(`Failed to delete S3 file ${doc.s3Key}: ${err.message}`);
      }
    }

    // Delete additional uploaded pages (multi-file uploads)
    const additionalFiles: string[] = Array.isArray(doc.extractedData?.additionalFiles)
      ? doc.extractedData.additionalFiles
      : [];
    for (const key of additionalFiles) {
      try {
        await this.mediaService.delete(key);
        pathsToInvalidate.push(`/${key}`);
      } catch (err: any) {
        this.logger.warn(`Failed to delete additional file ${key}: ${err.message}`);
      }
    }

    // Delete all extracted images (ingestion/{id}/images/*)
    try {
      await this.mediaService.deleteByPrefix(`ingestion/${id}/images/`);
      pathsToInvalidate.push(`/ingestion/${id}/images/*`);
    } catch (err: any) {
      this.logger.warn(`Failed to delete images for ${id}: ${err.message}`);
    }

    // Invalidate CDN cache
    if (pathsToInvalidate.length > 0) {
      await this.mediaService.invalidateCdn(pathsToInvalidate);
    }

    // Delete DB record
    await this.docRepo.remove(doc);
    this.logger.log(`Document ${id} fully deleted (DB + S3 + CDN invalidated)`);
    return true;
  }
}
