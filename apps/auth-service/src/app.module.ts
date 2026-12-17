import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { AuditInterceptor, AuditService as SharedAuditService, SharedModule } from '@fas/shared';
import { AUTH_PROVIDER } from './domain/ports/auth-provider.interface';
import { USER_REPOSITORY } from './domain/ports/user-repository.interface';
import { AuthService } from './application/services/auth.service';
import { RbacService } from './application/services/rbac.service';
import { PostgresUserRepository } from './infrastructure/persistence/adapters/postgres-user.repository';
import { UserOrmEntity } from './infrastructure/persistence/postgres/entities/user.orm-entity';
import { RoleOrmEntity } from './infrastructure/persistence/postgres/entities/role.orm-entity';
import { PermissionOrmEntity } from './infrastructure/persistence/postgres/entities/permission.orm-entity';
import { UserRoleOrmEntity } from './infrastructure/persistence/postgres/entities/user-role.orm-entity';
import { UserScopeOrmEntity } from './infrastructure/persistence/postgres/entities/user-scope.orm-entity';
import { AuditLogOrmEntity } from './infrastructure/persistence/postgres/entities/audit-log.orm-entity';
import { NotificationPreferenceOrmEntity } from './infrastructure/persistence/postgres/entities/notification-preference.orm-entity';
import { UserNotificationOrmEntity } from './infrastructure/persistence/postgres/entities/user-notification.orm-entity';
import { AuthResolver } from './interfaces/graphql/resolvers/auth.resolver';
import { EditorAccessResolver } from './interfaces/graphql/resolvers/editor-access.resolver';
import { UserAccessService } from './application/services/user-access.service';
import { AuditService } from './application/services/audit.service';
import { InternalAuditController } from './interfaces/http/internal-audit.controller';
import { InternalNotificationController } from './interfaces/http/internal-notification.controller';
import { NotificationResolver } from './interfaces/graphql/resolvers/notification.resolver';
import { NotificationService } from './application/services/notification.service';
import { NotificationCleanupListener } from './application/listeners/notification-cleanup.listener';
import cognitoConfig from './infrastructure/config/cognito.config';
import redisConfig from './infrastructure/config/redis.config';
import { typeormConfig } from './infrastructure/config/typeorm.config';
import { CognitoAdapter } from './infrastructure/adapters/cognito.adapter';
import { SubscriptionEventsListener } from './application/listeners/subscription-events.listener';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [cognitoConfig, redisConfig] }),
    SharedModule.forRoot(),
    TypeOrmModule.forRootAsync(typeormConfig),
    TypeOrmModule.forFeature([
      UserOrmEntity,
      RoleOrmEntity,
      PermissionOrmEntity,
      UserRoleOrmEntity,
      UserScopeOrmEntity,
      AuditLogOrmEntity,
      NotificationPreferenceOrmEntity,
      UserNotificationOrmEntity,
    ]),
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      playground: true,
    }),
  ],
  providers: [
    { provide: AUTH_PROVIDER, useClass: CognitoAdapter },
    { provide: USER_REPOSITORY, useClass: PostgresUserRepository },
    AuthService,
    RbacService,
    UserAccessService,
    AuditService,
    // RolesGuard can record access denials directly in the central audit log.
    { provide: SharedAuditService, useExisting: AuditService },
    {
      provide: APP_INTERCEPTOR,
      useFactory: (audit: AuditService) => new AuditInterceptor(audit as any),
      inject: [AuditService],
    },
    AuthResolver,
    EditorAccessResolver,
    NotificationResolver,
    NotificationService,
    NotificationCleanupListener,
    SubscriptionEventsListener,
  ],
  controllers: [InternalAuditController, InternalNotificationController],
  exports: [RbacService],
})
export class AppModule {}
