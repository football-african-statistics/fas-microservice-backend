import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { RbacService } from './rbac.service';
import { RoleOrmEntity } from '../../infrastructure/persistence/postgres/entities/role.orm-entity';
import { UserRoleOrmEntity } from '../../infrastructure/persistence/postgres/entities/user-role.orm-entity';
import { PermissionOrmEntity } from '../../infrastructure/persistence/postgres/entities/permission.orm-entity';

// Mock ioredis — must handle both default and named imports
const mockRedisInstance = {
  connect: jest.fn().mockResolvedValue(undefined),
  get: jest.fn().mockResolvedValue(null),
  setex: jest.fn().mockResolvedValue('OK'),
  del: jest.fn().mockResolvedValue(1),
  keys: jest.fn().mockResolvedValue([]),
  on: jest.fn(),
};

jest.mock('ioredis', () => {
  const MockRedis = jest.fn(() => mockRedisInstance);
  return { __esModule: true, default: MockRedis };
});

describe('RbacService', () => {
  let service: RbacService;
  let roleRepo: any;
  let userRoleRepo: any;

  const mockRoleRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    manager: { getRepository: jest.fn() },
  };

  const mockUserRoleRepo = {
    find: jest.fn(),
  };

  const mockPermissionsRepo = {
    find: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RbacService,
        { provide: getRepositoryToken(RoleOrmEntity), useValue: mockRoleRepo },
        { provide: getRepositoryToken(UserRoleOrmEntity), useValue: mockUserRoleRepo },
        { provide: getRepositoryToken(PermissionOrmEntity), useValue: mockPermissionsRepo },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue('localhost') } },
      ],
    }).compile();

    service = module.get<RbacService>(RbacService);
    roleRepo = mockRoleRepo;
    userRoleRepo = mockUserRoleRepo;
  });

  afterEach(() => jest.clearAllMocks());

  describe('getPermissionsForRole', () => {
    it('should return ["*"] for SUPER_ADMIN without querying DB', async () => {
      const result = await service.getPermissionsForRole('SUPER_ADMIN');
      expect(result).toEqual(['*']);
      expect(roleRepo.findOne).not.toHaveBeenCalled();
    });

    it('should query Postgres on cache miss and return permissions', async () => {
      roleRepo.findOne.mockResolvedValue({
        code: 'CLUB_ADMIN',
        permissions: [{ code: 'players:read' }, { code: 'players:create' }, { code: 'teams:read' }],
      });

      const result = await service.getPermissionsForRole('CLUB_ADMIN');
      expect(result).toEqual(['players:read', 'players:create', 'teams:read']);
      expect(roleRepo.findOne).toHaveBeenCalledWith({
        where: { code: 'CLUB_ADMIN', isActive: true },
        relations: ['permissions'],
      });
    });

    it('should return empty array for non-existent role', async () => {
      roleRepo.findOne.mockResolvedValue(null);
      const result = await service.getPermissionsForRole('FAKE_ROLE');
      expect(result).toEqual([]);
    });
  });

  describe('getUserRoles', () => {
    it('should return role codes for a user', async () => {
      userRoleRepo.find.mockResolvedValue([
        { role: { code: 'CLUB_ADMIN' } },
        { role: { code: 'PREMIUM' } },
      ]);

      const result = await service.getUserRoles('user-123');
      expect(result).toEqual(['CLUB_ADMIN', 'PREMIUM']);
      expect(userRoleRepo.find).toHaveBeenCalledWith({
        where: { userId: 'user-123' },
        relations: ['role'],
      });
    });

    it('should return empty array if user has no roles', async () => {
      userRoleRepo.find.mockResolvedValue([]);
      const result = await service.getUserRoles('user-456');
      expect(result).toEqual([]);
    });
  });

  describe('getAllRoles', () => {
    it('should return all active roles', async () => {
      const mockRoles = [
        { id: '1', code: 'SUPER_ADMIN', name: 'Super Admin', isActive: true },
        { id: '2', code: 'PUBLIC', name: 'Public', isActive: true },
      ];
      roleRepo.find.mockResolvedValue(mockRoles);

      const result = await service.getAllRoles();
      expect(result).toEqual(mockRoles);
      expect(roleRepo.find).toHaveBeenCalledWith({
        where: { isActive: true },
        order: { code: 'ASC' },
      });
    });
  });

  describe('getAllPermissions', () => {
    it('should return all permissions ordered by module and code', async () => {
      const mockPerms = [
        { id: '1', code: 'players:read', module: 'players' },
        { id: '2', code: 'players:create', module: 'players' },
        { id: '3', code: 'teams:read', module: 'teams' },
      ];
      mockPermissionsRepo.find.mockResolvedValue(mockPerms);

      const result = await service.getAllPermissions();
      expect(result).toEqual(mockPerms);
      expect(mockPermissionsRepo.find).toHaveBeenCalledWith({
        order: { module: 'ASC', code: 'ASC' },
      });
    });
  });

  describe('getAllRolesWithPermissions', () => {
    it('should return roles mapped with permission codes', async () => {
      mockRoleRepo.find.mockResolvedValue([
        {
          id: '1',
          code: 'CLUB_ADMIN',
          name: 'Club Admin',
          description: 'Manage club',
          permissions: [{ code: 'players:read' }, { code: 'teams:read' }],
        },
      ]);

      const result = await service.getAllRolesWithPermissions();
      expect(result).toEqual([
        {
          id: '1',
          code: 'CLUB_ADMIN',
          name: 'Club Admin',
          description: 'Manage club',
          permissions: ['players:read', 'teams:read'],
        },
      ]);
    });
  });

  describe('invalidateRoleCache', () => {
    it('should delete the Redis key for a role when Redis is available', async () => {
      // Simulate a successful connection (set by onModuleInit at runtime).
      (service as any).redisAvailable = true;
      await service.invalidateRoleCache('CLUB_ADMIN');
      expect(mockRedisInstance.del).toHaveBeenCalledWith('rbac:role_permissions:CLUB_ADMIN');
    });

    it('should no-op when Redis is unavailable', async () => {
      (service as any).redisAvailable = false;
      await service.invalidateRoleCache('CLUB_ADMIN');
      expect(mockRedisInstance.del).not.toHaveBeenCalled();
    });
  });

  describe('invalidateAllCache', () => {
    it('should delete all RBAC keys from Redis when available', async () => {
      (service as any).redisAvailable = true;
      mockRedisInstance.keys.mockResolvedValue([
        'rbac:role_permissions:CLUB_ADMIN',
        'rbac:role_permissions:PUBLIC',
      ]);
      await service.invalidateAllCache();
      expect(mockRedisInstance.del).toHaveBeenCalledWith(
        'rbac:role_permissions:CLUB_ADMIN',
        'rbac:role_permissions:PUBLIC',
      );
    });

    it('should not call del when no keys exist', async () => {
      (service as any).redisAvailable = true;
      mockRedisInstance.keys.mockResolvedValue([]);
      await service.invalidateAllCache();
      expect(mockRedisInstance.del).not.toHaveBeenCalled();
    });
  });
});
