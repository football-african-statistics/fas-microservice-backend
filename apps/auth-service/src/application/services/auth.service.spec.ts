import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RbacService } from './rbac.service';
import { AUTH_PROVIDER } from '../../domain/ports/auth-provider.interface';
import { USER_REPOSITORY } from '../../domain/ports/user-repository.interface';

describe('AuthService', () => {
  let service: AuthService;
  let authProvider: any;
  let userRepository: any;
  let rbacService: any;

  beforeEach(async () => {
    authProvider = {
      signUp: jest.fn(),
      confirmSignUp: jest.fn(),
      signIn: jest.fn(),
      refreshTokens: jest.fn(),
      forgotPassword: jest.fn(),
      confirmForgotPassword: jest.fn(),
      verifyMfa: jest.fn(),
      setupMfa: jest.fn(),
      verifyMfaSetup: jest.fn(),
      getPermissionsForRole: jest.fn(),
    };

    userRepository = {
      create: jest.fn(),
      findByEmail: jest.fn(),
      findByCognitoSub: jest.fn(),
      updateRoles: jest.fn(),
    };

    rbacService = {
      getPermissionsForRole: jest.fn(),
      getAllRoles: jest.fn(),
      getAllPermissions: jest.fn(),
      getAllRolesWithPermissions: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: AUTH_PROVIDER, useValue: authProvider },
        { provide: USER_REPOSITORY, useValue: userRepository },
        { provide: RbacService, useValue: rbacService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('signUp', () => {
    it('should create user with valid role', async () => {
      authProvider.signUp.mockResolvedValue({ userSub: 'sub-123', confirmed: false });
      userRepository.create.mockResolvedValue({
        id: 'uuid',
        cognitoSub: 'sub-123',
        email: 'test@test.com',
        roles: ['CLUB_ADMIN'],
      });

      const result = await service.signUp({
        email: 'test@test.com',
        password: 'Test123!',
        role: 'CLUB_ADMIN',
      } as any);

      expect(result.userSub).toBe('sub-123');
      expect(authProvider.signUp).toHaveBeenCalled();
      expect(userRepository.create).toHaveBeenCalledWith('sub-123', 'test@test.com', [
        'CLUB_ADMIN',
      ]);
    });

    it('should throw BadRequestException for invalid role', async () => {
      await expect(
        service.signUp({
          email: 'test@test.com',
          password: 'Test123!',
          role: 'INVALID_ROLE',
        } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getPermissionsForRole', () => {
    it('should delegate to RbacService', async () => {
      rbacService.getPermissionsForRole.mockResolvedValue(['players:read', 'teams:read']);
      const result = await service.getPermissionsForRole('COACH');
      expect(result).toEqual(['players:read', 'teams:read']);
      expect(rbacService.getPermissionsForRole).toHaveBeenCalledWith('COACH');
    });
  });

  describe('getRoles', () => {
    it('should return all roles from RbacService', async () => {
      const mockRoles = [{ code: 'SUPER_ADMIN' }, { code: 'PUBLIC' }];
      rbacService.getAllRoles.mockResolvedValue(mockRoles);
      const result = await service.getRoles();
      expect(result).toEqual(mockRoles);
    });
  });

  describe('getPermissions', () => {
    it('should return all permissions from RbacService', async () => {
      const mockPerms = [{ code: 'players:read' }, { code: 'players:create' }];
      rbacService.getAllPermissions.mockResolvedValue(mockPerms);
      const result = await service.getPermissions();
      expect(result).toEqual(mockPerms);
    });
  });

  describe('refreshTokens', () => {
    it('should delegate refreshTokens to authProvider', async () => {
      const mockTokens = {
        accessToken: 'new-acc',
        idToken: 'new-id',
        refreshToken: 'ref-token',
      };
      authProvider.refreshTokens.mockResolvedValue(mockTokens);
      const result = await service.refreshTokens('ref-token', 'user@example.com');
      expect(result).toEqual(mockTokens);
      expect(authProvider.refreshTokens).toHaveBeenCalledWith('ref-token', 'user@example.com');
    });
  });
});
