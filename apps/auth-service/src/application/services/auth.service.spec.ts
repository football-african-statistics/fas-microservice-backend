import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RbacService } from './rbac.service';
import { UserAccessService } from './user-access.service';
import { AuditService } from './audit.service';
import { NotificationCleanupListener } from '../listeners/notification-cleanup.listener';
import { AUTH_PROVIDER } from '../../domain/ports/auth-provider.interface';
import { USER_REPOSITORY } from '../../domain/ports/user-repository.interface';

describe('AuthService', () => {
  let service: AuthService;
  let authProvider: any;
  let userRepository: any;
  let rbacService: any;
  let userAccessService: any;
  let notificationCleanup: any;

  beforeEach(async () => {
    notificationCleanup = { onAccountDeleted: jest.fn().mockResolvedValue(undefined) };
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
      setUserEnabled: jest.fn().mockResolvedValue(undefined),
      setPrimaryRole: jest.fn().mockResolvedValue(undefined),
      deleteUser: jest.fn().mockResolvedValue(undefined),
    };

    userRepository = {
      create: jest.fn(),
      findByEmail: jest.fn().mockResolvedValue(null),
      findByCognitoSub: jest.fn(),
      updateRoles: jest.fn(),
      updateCognitoSub: jest.fn().mockResolvedValue(undefined),
      removeAllRoles: jest.fn().mockResolvedValue(undefined),
      deleteAccount: jest.fn().mockResolvedValue(undefined),
      countByRole: jest.fn().mockResolvedValue(2),
    };

    rbacService = {
      getPermissionsForRole: jest.fn(),
      getAllRoles: jest.fn(),
      getAllPermissions: jest.fn(),
      getAllRolesWithPermissions: jest.fn(),
      findActiveRole: jest.fn().mockResolvedValue({ code: 'CLUB_ADMIN' }),
    };

    userAccessService = {
      refreshUser: jest.fn().mockResolvedValue(null),
      invalidate: jest.fn().mockResolvedValue(undefined),
      resolveAccess: jest.fn().mockResolvedValue({ roles: ['SUPER_ADMIN'] }),
      removeScopesForRole: jest.fn().mockResolvedValue(undefined),
      removeAllScopes: jest.fn().mockResolvedValue(undefined),
    };

    const auditService = { record: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: AUTH_PROVIDER, useValue: authProvider },
        { provide: USER_REPOSITORY, useValue: userRepository },
        { provide: RbacService, useValue: rbacService },
        { provide: UserAccessService, useValue: userAccessService },
        { provide: AuditService, useValue: auditService },
        { provide: NotificationCleanupListener, useValue: notificationCleanup },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('signUp', () => {
    it('always creates PUBLIC accounts and rejects privileged self-assignment', async () => {
      authProvider.signUp.mockResolvedValue({ userSub: 'sub-123', confirmed: false });
      userRepository.create.mockResolvedValue({
        id: 'uuid',
        cognitoSub: 'sub-123',
        email: 'test@test.com',
        roles: ['PUBLIC'],
      });

      const result = await service.signUp({
        email: 'test@test.com',
        password: 'Test123!',
        role: 'PUBLIC',
      } as any);

      expect(result.userSub).toBe('sub-123');
      expect(authProvider.signUp).toHaveBeenCalledWith(expect.objectContaining({ role: 'PUBLIC' }));
      expect(userRepository.create).toHaveBeenCalledWith('sub-123', 'test@test.com', ['PUBLIC']);

      await expect(
        service.signUp({
          email: 'test@test.com',
          password: 'Test123!',
          role: 'SUPER_ADMIN',
        } as any),
      ).rejects.toThrow('Privileged roles cannot be self-assigned');
    });
  });

  describe('role administration', () => {
    it('forbids ADMIN from assigning SUPER_ADMIN', async () => {
      const userAccessService = {
        resolveAccess: jest.fn().mockResolvedValue({ roles: ['ADMIN'] }),
      };
      const module = await Test.createTestingModule({
        providers: [
          AuthService,
          { provide: AUTH_PROVIDER, useValue: authProvider },
          { provide: USER_REPOSITORY, useValue: userRepository },
          { provide: RbacService, useValue: rbacService },
          { provide: UserAccessService, useValue: userAccessService },
          { provide: AuditService, useValue: { record: jest.fn() } },
        ],
      }).compile();
      const adminService = module.get(AuthService);

      await expect(
        adminService.assignRoleByEmail(
          { sub: 'admin-sub', email: 'admin@test.com', role: 'ADMIN' },
          'victim@test.com',
          'SUPER_ADMIN',
        ),
      ).rejects.toThrow('Only SUPER_ADMIN can manage privileged roles');
    });

    it('forbids an ADMIN from assigning itself SUPER_ADMIN', async () => {
      const userAccessService = {
        resolveAccess: jest.fn().mockResolvedValue({ roles: ['ADMIN'] }),
      };
      const module = await Test.createTestingModule({
        providers: [
          AuthService,
          { provide: AUTH_PROVIDER, useValue: authProvider },
          { provide: USER_REPOSITORY, useValue: userRepository },
          { provide: RbacService, useValue: rbacService },
          { provide: UserAccessService, useValue: userAccessService },
          { provide: AuditService, useValue: { record: jest.fn() } },
        ],
      }).compile();
      const adminService = module.get(AuthService);

      await expect(
        adminService.assignRoleByEmail(
          { sub: 'admin-sub', email: 'admin@test.com', role: 'ADMIN' },
          'admin@test.com',
          'SUPER_ADMIN',
        ),
      ).rejects.toThrow('Only SUPER_ADMIN can manage privileged roles');
    });

    it('forbids administrators from changing their own roles', async () => {
      userRepository.findByEmail.mockResolvedValue({
        id: 'u-admin',
        email: 'admin@test.com',
        roles: ['ADMIN'],
        cognitoSub: 'admin-sub',
      });
      await expect(
        service.assignRoleByEmail(
          { sub: 'admin-sub', email: 'admin@test.com', role: 'ADMIN' },
          'admin@test.com',
          'CLUB_ADMIN',
        ),
      ).rejects.toThrow('Administrators cannot change their own roles');
    });
  });

  describe('deleteUser', () => {
    it('deletes the Cognito identity and the local account', async () => {
      userRepository.findByEmail.mockResolvedValue({
        id: 'u1',
        email: 'user@test.com',
        roles: ['PUBLIC'],
        cognitoSub: 'sub-1',
      });

      await expect(
        service.deleteUser(
          { sub: 'admin-sub', email: 'admin@test.com', role: 'SUPER_ADMIN' },
          'user@test.com',
        ),
      ).resolves.toBe(true);

      expect(authProvider.deleteUser).toHaveBeenCalledWith('user@test.com');
      expect(userRepository.deleteAccount).toHaveBeenCalledWith('u1');
      expect(userAccessService.removeAllScopes).toHaveBeenCalledWith('u1');
      expect(userAccessService.invalidate).toHaveBeenCalledWith('u1');
    });

    it('refuses to delete the last SUPER_ADMIN', async () => {
      userRepository.findByEmail.mockResolvedValue({
        id: 'u1',
        email: 'root@test.com',
        roles: ['SUPER_ADMIN'],
        cognitoSub: 'sub-1',
      });
      userRepository.countByRole.mockResolvedValue(1);

      await expect(
        service.deleteUser(
          { sub: 'admin-sub', email: 'admin@test.com', role: 'SUPER_ADMIN' },
          'root@test.com',
        ),
      ).rejects.toThrow('The last SUPER_ADMIN cannot be deleted');
    });
  });

  describe('pending account reconciliation', () => {
    it('links a pre-assigned pending account on first real sign-in', async () => {
      userRepository.findByCognitoSub.mockResolvedValue(null);
      userRepository.findByEmail.mockResolvedValue({
        id: 'u1',
        email: 'pending@test.com',
        cognitoSub: 'pending_123',
      });
      const payload = Buffer.from(JSON.stringify({ sub: 'real-sub' })).toString('base64url');
      authProvider.signIn.mockResolvedValue({
        mfaRequired: false,
        idToken: `x.${payload}.y`,
        accessToken: 'a',
        refreshToken: 'r',
      });

      await expect(
        service.signIn({ email: 'pending@test.com', password: 'Test123!' } as any),
      ).resolves.toMatchObject({ mfaRequired: false });
      expect(userRepository.updateCognitoSub).toHaveBeenCalledWith('u1', 'real-sub');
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
