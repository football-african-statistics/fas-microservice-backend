import { Resolver, Query, Mutation, Args, ID, ObjectType, Int } from '@nestjs/graphql';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, Raw } from 'typeorm';
import { UseGuards, Logger } from '@nestjs/common';
import {
  JwtAuthGuard,
  RolesGuard,
  Roles,
  CurrentUser,
  MediaService,
  Paginated,
  buildPaginationMeta,
} from '@fas/shared';

import { UploadDocumentCommand } from '@application/commands/upload-document.command';
import { ProcessDocumentCommand } from '@application/commands/process-document.command';
import { ReviewDocumentCommand } from '@application/commands/review-document.command';
import { ReclassifyDocumentCommand } from '@application/commands/reclassify-document.command';
import { ReopenDocumentCommand } from '@application/commands/reopen-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { UploadResult } from '@interfaces/graphql/types/upload-result.type';
import { IngestionDocument } from '@interfaces/graphql/types/ingestion-document.type';
import { ReviewDocumentInput, ReclassifyDocumentInput } from '@interfaces/graphql/inputs';
import { DocumentStatus, DocumentType } from '@domain/enums';

import { IngestionUploadInput } from '@interfaces/graphql/inputs/ingestion-upload.input';
import { IngestionProcessInput } from '@interfaces/graphql/inputs/process-document.input';
import { IngestionDocumentsArgs } from '@interfaces/graphql/inputs';

@ObjectType()
class IngestionDocumentsResponse extends Paginated(IngestionDocument) {}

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
    @CurrentUser() user: { sub: string },
  ) {
    // The JWT payload exposes `sub` (Cognito user id); there is no `id` field.
    return this.commandBus.execute(
      new UploadDocumentCommand({ ...ingestionUploadInput }, user.sub),
    );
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
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'ingestionReclassify',
    description: 'Change the document type in REVIEW and re-run the LLM with the new prompt.',
  })
  async reclassify(@Args('input') input: ReclassifyDocumentInput): Promise<boolean> {
    await this.commandBus.execute(
      new ReclassifyDocumentCommand(input.documentId, input.documentType),
    );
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
    @CurrentUser() user: { sub: string },
  ): Promise<boolean> {
    await this.commandBus.execute(new ReviewDocumentCommand(input, user.sub));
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
    return doc ? this.withSignedUrls(doc) : null;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Query(() => IngestionDocumentsResponse, {
    name: 'ingestionDocuments',
    description: 'Paginated list of documents, optionally filtered by status.',
  })
  async listDocuments(
    @Args('status', { type: () => DocumentStatus, nullable: true }) status?: DocumentStatus,
    @Args('documentType', { type: () => DocumentType, nullable: true }) documentType?: DocumentType,
    @Args('search', { nullable: true }) search?: string,
    @Args('page', { type: () => Int, nullable: true }) pageArg?: number,
    @Args('limit', { type: () => Int, nullable: true }) limitArg?: number,
  ) {
    // Through the federated gateway these scalars can arrive as strings;
    // TypeORM requires real numbers for skip/take.
    const page = Math.max(1, Number(pageArg) || 1);
    const limit = Math.min(100, Math.max(1, Number(limitArg) || 25));
    const where: FindOptionsWhere<IngestionDocumentOrmEntity> = {};
    if (status) where.status = status;
    if (documentType) where.documentType = documentType;
    if (search?.trim()) {
      where.originalFilename = Raw((alias) => `LOWER(${alias}) LIKE LOWER(:search)`, {
        search: `%${search.trim()}%`,
      });
    }
    const [docs, total] = await this.docRepo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    const items = await Promise.all(docs.map((d) => this.withSignedUrls(d)));
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  /**
   * Generate short-lived presigned URLs on the fly: the original uploaded file
   * and the extracted images live in a private bucket, so persisted URLs would
   * return 403. Signed URLs are generated per-query (default 1h) and never stored.
   */
  private async withSignedUrls(doc: IngestionDocumentOrmEntity): Promise<IngestionDocument> {
    const originalUrl = await this.mediaService.getReadUrl(doc.s3Key, 3600).catch(() => null);

    const data = doc.extractedData;
    let extractedData = data;
    if (data) {
      const keys: string[] = Array.isArray(data.imageKeys) ? data.imageKeys : [];
      if (keys.length > 0) {
        const imageUrls = await Promise.all(
          keys.map((key) => this.mediaService.getReadUrl(key, 3600).catch(() => null)),
        );
        extractedData = { ...data, imageUrls: imageUrls.filter(Boolean) };
      }
    }

    // Additional pages of a multi-file upload (images grouped by send timestamp).
    const additionalKeys: string[] = Array.isArray(doc.extractedData?.additionalFiles)
      ? doc.extractedData.additionalFiles
      : [];
    const additionalFileUrls = additionalKeys.length
      ? (
          await Promise.all(
            additionalKeys.map((key) => this.mediaService.getReadUrl(key, 3600).catch(() => null)),
          )
        ).filter(Boolean)
      : undefined;

    // Return a copy with signed URLs added (do NOT persist these).
    return {
      ...doc,
      originalUrl: originalUrl ?? undefined,
      additionalFileUrls: additionalFileUrls as string[] | undefined,
      extractedData,
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'ingestionReopen',
    description: 'Reopen an approved/rejected document for review (no new entity is created).',
  })
  async reopen(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    await this.commandBus.execute(new ReopenDocumentCommand(id));
    return true;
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
