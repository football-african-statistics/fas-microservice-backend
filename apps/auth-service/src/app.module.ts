import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { SharedModule } from '@fas/shared';
import { AUTH_PROVIDER } from './domain/ports/auth-provider.interface';
import { USER_REPOSITORY } from './domain/ports/user-repository.interface';
import { AuthService } from './application/services/auth.service';
import { RbacService } from './application/services/rbac.service';
import { CognitoAdapter } from './infrastructure/cognito/cognito.adapter';
import { PostgresUserRepository } from './infrastructure/persistence/adapters/postgres-user.repository';
import { UserOrmEntity } from './infrastructure/persistence/postgres/entities/user.orm-entity';
import { RoleOrmEntity } from './infrastructure/persistence/postgres/entities/role.orm-entity';
import { PermissionOrmEntity } from './infrastructure/persistence/postgres/entities/permission.orm-entity';
import { UserRoleOrmEntity } from './infrastructure/persistence/postgres/entities/user-role.orm-entity';
import { AuthResolver } from './interfaces/graphql/auth.resolver';
import cognitoConfig from './infrastructure/config/cognito.config';
import redisConfig from './infrastructure/config/redis.config';
import { typeormConfig } from './infrastructure/config/typeorm.config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [cognitoConfig, redisConfig] }),
    SharedModule.forRoot(),
    TypeOrmModule.forRootAsync(typeormConfig),
    TypeOrmModule.forFeature([UserOrmEntity, RoleOrmEntity, PermissionOrmEntity, UserRoleOrmEntity]),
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
    AuthResolver,
  ],
  exports: [RbacService],
})
export class AppModule {}
