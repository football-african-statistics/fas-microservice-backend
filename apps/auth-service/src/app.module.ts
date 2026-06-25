import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { JwtStrategy } from '@fas/shared';
import { AUTH_PROVIDER } from './domain/ports/auth-provider.interface';
import { USER_REPOSITORY } from './domain/ports/user-repository.interface';
import { AuthService } from './application/services/auth.service';
import { CognitoAdapter } from './infrastructure/cognito/cognito.adapter';
import { PostgresUserRepository } from './infrastructure/persistence/adapters/postgres-user.repository';
import { UserOrmEntity } from './infrastructure/persistence/postgres/entities/user.orm-entity';
import { AuthResolver } from './interfaces/graphql/auth.resolver';
import cognitoConfig from './infrastructure/config/cognito.config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [cognitoConfig] }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('POSTGRES_HOST', 'localhost'),
        port: config.get<number>('POSTGRES_PORT', 5432),
        username: config.get('POSTGRES_USER', 'fas'),
        password: config.get('POSTGRES_PASSWORD', 'fas'),
        database: config.get('AUTH_POSTGRES_DB', config.get('POSTGRES_DB', 'fas_auth')),
        entities: [UserOrmEntity],
        synchronize: config.get('NODE_ENV') !== 'production',
        migrationsRun: config.get('NODE_ENV') === 'production',
        migrations: ['dist/infrastructure/persistence/migrations/*.js'],
        ssl: config.get('POSTGRES_SSL', 'false') === 'true' ? { rejectUnauthorized: false } : false,
      }),
    }),
    TypeOrmModule.forFeature([UserOrmEntity]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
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
    AuthResolver,
    JwtStrategy,
  ],
})
export class AppModule {}
