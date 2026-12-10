import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { FascastEpisodeOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-episode.orm-entity';
import { FascastReferenceAuditOrmEntity } from '@infrastructure/persistence/postgres/entities/fascast-reference-audit.orm-entity';
import { FascastRelatedEntityType } from '@domain/enums';
import {
  ReferenceReconciliationService,
  REFERENCE_RESOLVER,
  serviceEndpointsFromConfig,
} from './reference-reconciliation.service';
import { ENTITY_QUERIES, GraphQlEntityReferenceResolver } from './reference-reconciliation';

describe('ReferenceReconciliationService', () => {
  let service: ReferenceReconciliationService;
  const episodeRepo = { find: jest.fn() };
  const auditRepo = { create: jest.fn((x) => x), save: jest.fn() };
  const resolver = { resolve: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    auditRepo.save.mockResolvedValue(undefined);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReferenceReconciliationService,
        { provide: getRepositoryToken(FascastEpisodeOrmEntity), useValue: episodeRepo },
        { provide: getRepositoryToken(FascastReferenceAuditOrmEntity), useValue: auditRepo },
        { provide: REFERENCE_RESOLVER, useValue: resolver },
      ],
    }).compile();
    service = module.get(ReferenceReconciliationService);
  });

  it('audits only episodes with a related reference and never deletes', async () => {
    // El filtro SQL ya excluye filas sin referencia; el repositorio entrega
    // únicamente candidatos completos.
    episodeRepo.find.mockResolvedValue([
      { id: 'e1', relatedEntityType: FascastRelatedEntityType.TEAM, relatedEntityId: 't1' },
      { id: 'e3', relatedEntityType: FascastRelatedEntityType.PLAYER, relatedEntityId: 'p1' },
    ]);
    resolver.resolve
      .mockResolvedValueOnce({ status: 'VALID' })
      .mockResolvedValueOnce({ status: 'MISSING', details: 'not found' });

    await service.reconcile();

    expect(resolver.resolve).toHaveBeenCalledTimes(2);
    expect(auditRepo.save).toHaveBeenCalledTimes(2);
    expect(auditRepo.save).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ episodeId: 'e1', status: 'VALID' }),
    );
    expect(auditRepo.save).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ episodeId: 'e3', status: 'MISSING' }),
    );
  });

  it('does not run overlapping reconciliations', async () => {
    let resolveFirst: () => void = () => undefined;
    episodeRepo.find.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFirst = () => resolve([]);
        }),
    );
    const first = service.reconcile();
    const second = service.reconcile();
    await second;
    expect(episodeRepo.find).toHaveBeenCalledTimes(1);
    resolveFirst();
    await first;
  });

  it('filters candidates by non-null reference columns', async () => {
    episodeRepo.find.mockResolvedValue([]);
    await service.reconcile();
    expect(episodeRepo.find).toHaveBeenCalledWith({
      where: {
        relatedEntityType: expect.anything(),
        relatedEntityId: expect.anything(),
      },
    });
  });
});

describe('GraphQlEntityReferenceResolver', () => {
  const endpoints = {
    [FascastRelatedEntityType.TEAM]: 'http://teams/graphql',
    [FascastRelatedEntityType.PLAYER]: 'http://teams/graphql',
    [FascastRelatedEntityType.MATCH]: 'http://competitions/graphql',
    [FascastRelatedEntityType.COMPETITION]: 'http://competitions/graphql',
    [FascastRelatedEntityType.COUNTRY]: 'http://geography/graphql',
  };

  it('returns VALID when the owning service returns the entity', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { team: { id: 't1' } } }),
    });
    const resolver = new GraphQlEntityReferenceResolver(endpoints, fetchMock as any);
    await expect(resolver.resolve(FascastRelatedEntityType.TEAM, 't1')).resolves.toEqual({
      status: 'VALID',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://teams/graphql',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining(ENTITY_QUERIES[FascastRelatedEntityType.TEAM]),
      }),
    );
  });

  it('returns MISSING when the owning service returns null', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { team: null } }),
    });
    const resolver = new GraphQlEntityReferenceResolver(endpoints, fetchMock as any);
    const result = await resolver.resolve(FascastRelatedEntityType.TEAM, 'missing');
    expect(result.status).toBe('MISSING');
  });

  it('returns SERVICE_UNAVAILABLE for HTTP or GraphQL errors', async () => {
    const httpResolver = new GraphQlEntityReferenceResolver(
      endpoints,
      jest.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) }) as any,
    );
    await expect(httpResolver.resolve(FascastRelatedEntityType.MATCH, 'm1')).resolves.toEqual(
      expect.objectContaining({ status: 'SERVICE_UNAVAILABLE' }),
    );

    const gqlResolver = new GraphQlEntityReferenceResolver(
      endpoints,
      jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ errors: [{ message: 'boom' }] }),
      }) as any,
    );
    await expect(gqlResolver.resolve(FascastRelatedEntityType.PLAYER, 'p1')).resolves.toEqual(
      expect.objectContaining({ status: 'SERVICE_UNAVAILABLE' }),
    );
  });

  it('uses direct service URLs instead of the gateway', () => {
    const config = {
      get: jest.fn((_k: string, fallback: string) => fallback),
    } as unknown as ConfigService;
    const urls = serviceEndpointsFromConfig(config);
    expect(urls[FascastRelatedEntityType.COMPETITION]).toBe('http://localhost:3004/graphql');
    expect(urls[FascastRelatedEntityType.TEAM]).toBe('http://localhost:3002/graphql');
    expect(urls[FascastRelatedEntityType.COUNTRY]).toBe('http://localhost:3000/graphql');
  });
});
