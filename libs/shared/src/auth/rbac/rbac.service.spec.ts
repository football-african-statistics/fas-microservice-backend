import { ConfigService } from '@nestjs/config';
import { RbacService } from './rbac.service';
import { ROLE_PERMISSIONS } from '../constants/role-permissions';

// Mock ioredis
const mockRedisInstance = {
  connect: jest.fn().mockResolvedValue(undefined),
  get: jest.fn().mockResolvedValue(null),
  setex: jest.fn().mockResolvedValue('OK'),
  del: jest.fn().mockResolvedValue(1),
  keys: jest.fn().mockResolvedValue([]),
};

jest.mock('ioredis', () => {
  const MockRedis = jest.fn(() => mockRedisInstance);
  return { __esModule: true, default: MockRedis };
});

describe('RbacService (shared)', () => {
  let service: RbacService;

  beforeEach(async () => {
    const config = { get: jest.fn().mockReturnValue('localhost') } as unknown as ConfigService;
    service = new RbacService(config);
    await service.onModuleInit();
    jest.clearAllMocks();
  });

  describe('getPermissionsForRole', () => {
    it('should return permissions from Redis cache when available', async () => {
      mockRedisInstance.get.mockResolvedValue(JSON.stringify(['players:read', 'teams:read']));

      const result = await service.getPermissionsForRole('CLUB_ADMIN');
      expect(result).toEqual(['players:read', 'teams:read']);
      expect(mockRedisInstance.get).toHaveBeenCalledWith('rbac:role_permissions:CLUB_ADMIN');
    });

    it('should fallback to static ROLE_PERMISSIONS on cache miss', async () => {
      mockRedisInstance.get.mockResolvedValue(null);

      const result = await service.getPermissionsForRole('PUBLIC');
      expect(result).toEqual(ROLE_PERMISSIONS['PUBLIC']);
    });

    it('should fallback to PUBLIC permissions for unknown role', async () => {
      mockRedisInstance.get.mockResolvedValue(null);

      const result = await service.getPermissionsForRole('UNKNOWN_ROLE');
      expect(result).toEqual(ROLE_PERMISSIONS['PUBLIC']);
    });

    it('should fallback to static when Redis throws error', async () => {
      mockRedisInstance.get.mockRejectedValue(new Error('Redis connection lost'));

      const result = await service.getPermissionsForRole('COACH');
      expect(result).toEqual(ROLE_PERMISSIONS['COACH']);
    });
  });

  describe('hasPermission', () => {
    it('should return true when role has the permission via Redis', async () => {
      mockRedisInstance.get.mockResolvedValue(JSON.stringify(['players:read', 'teams:read']));

      const result = await service.hasPermission('CLUB_ADMIN', 'players:read');
      expect(result).toBe(true);
    });

    it('should return false when role lacks the permission', async () => {
      mockRedisInstance.get.mockResolvedValue(JSON.stringify(['standings:read']));

      const result = await service.hasPermission('PUBLIC', 'players:create');
      expect(result).toBe(false);
    });

    it('should return true for wildcard (*) permission', async () => {
      mockRedisInstance.get.mockResolvedValue(JSON.stringify(['*']));

      const result = await service.hasPermission('SUPER_ADMIN', 'anything:delete');
      expect(result).toBe(true);
    });
  });

  describe('hasAllPermissions', () => {
    it('should return true when role has all required permissions', async () => {
      mockRedisInstance.get.mockResolvedValue(
        JSON.stringify(['players:read', 'players:create', 'teams:read']),
      );

      const result = await service.hasAllPermissions('CLUB_ADMIN', ['players:read', 'teams:read']);
      expect(result).toBe(true);
    });

    it('should return false when role is missing one required permission', async () => {
      mockRedisInstance.get.mockResolvedValue(JSON.stringify(['players:read']));

      const result = await service.hasAllPermissions('CLUB_ADMIN', ['players:read', 'players:delete']);
      expect(result).toBe(false);
    });

    it('should return true for wildcard regardless of required permissions', async () => {
      mockRedisInstance.get.mockResolvedValue(JSON.stringify(['*']));

      const result = await service.hasAllPermissions('SUPER_ADMIN', ['players:delete', 'admin:nuke']);
      expect(result).toBe(true);
    });
  });

  describe('when Redis is unavailable', () => {
    let serviceNoRedis: RbacService;

    beforeEach(() => {
      serviceNoRedis = new RbacService(undefined);
      // Simulate Redis not being available (onModuleInit would have failed)
      (serviceNoRedis as any).redis = null;
    });

    it('should use static fallback for SUPER_ADMIN', async () => {
      const result = await serviceNoRedis.getPermissionsForRole('SUPER_ADMIN');
      expect(result).toEqual(ROLE_PERMISSIONS['SUPER_ADMIN']);
    });

    it('should use static fallback for CLUB_ADMIN', async () => {
      const result = await serviceNoRedis.getPermissionsForRole('CLUB_ADMIN');
      expect(result).toEqual(ROLE_PERMISSIONS['CLUB_ADMIN']);
    });

    it('should handle wildcard in hasAllPermissions from static', async () => {
      const result = await serviceNoRedis.hasAllPermissions('SUPER_ADMIN', ['anything:ever']);
      expect(result).toBe(true);
    });
  });
});
