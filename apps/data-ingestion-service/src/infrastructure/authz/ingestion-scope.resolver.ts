import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  argString,
  EditorialScopeRegistry,
  EditorialScopeResolver,
  ResolvedResourceScope,
} from '@fas/shared';
import { IngestionDocumentOrmEntity } from '../persistence/postgres/entities/ingestion-document.orm-entity';
import { MediaAssetOrmEntity } from '../persistence/postgres/entities/media-asset.orm-entity';

const OPERATIONS = new Set([
  'ingestionUpload',
  'ingestionProcess',
  'ingestionReclassify',
  'ingestionReview',
  'ingestionReopen',
  'ingestionDocumentDelete',
  'mediaAssetRequestUpload',
  'mediaAssetCreate',
  'mediaAssetDelete',
  'mediaAssetApprove',
  'mediaAssetReject',
  'mediaAssetStartTranscode',
  'mediaAssetSyncTranscode',
]);

/**
 * Ingestion/media records do not carry an authoritative country or league.
 * They are therefore restricted to global admins/operators; an editor cannot
 * approve a document by claiming a scope from client-provided references.
 */
@Injectable()
export class IngestionScopeResolver implements EditorialScopeResolver, OnModuleInit {
  constructor(
    private readonly dataSource: DataSource,
    private readonly registry: EditorialScopeRegistry,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  supports(resource: string): boolean {
    return OPERATIONS.has(resource);
  }

  async resolve(
    resource: string,
    args: Record<string, unknown>,
  ): Promise<ResolvedResourceScope | null> {
    if (resource === 'ingestionUpload' || resource === 'mediaAssetRequestUpload') {
      return {
        global: true,
        entityType: resource.startsWith('ingestion') ? 'document' : 'media_asset',
      };
    }
    if (resource === 'mediaAssetCreate') {
      return { global: true, entityType: 'media_asset', entityId: argString(args, 'ownerId') };
    }

    if (resource.startsWith('mediaAsset')) {
      const id = argString(args, 'id');
      if (!id) return null;
      const asset = await this.dataSource
        .getRepository(MediaAssetOrmEntity)
        .findOne({ where: { id } });
      return asset ? { global: true, entityType: 'media_asset', entityId: asset.id } : null;
    }

    const id = argString(args, 'documentId') ?? argString(args, 'id');
    if (!id) return null;
    const doc = await this.dataSource
      .getRepository(IngestionDocumentOrmEntity)
      .findOne({ where: { id } });
    return doc ? { global: true, entityType: 'document', entityId: doc.id } : null;
  }
}
