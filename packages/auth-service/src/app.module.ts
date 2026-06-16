import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { JwtStrategy } from '@fas/shared';
import { AUTH_PROVIDER } from './domain/ports/auth-provider.interface';
import { AuthService } from './application/services/auth.service';
import { CognitoAdapter } from './infrastructure/cognito/cognito.adapter';
import { AuthResolver } from './interfaces/graphql/auth.resolver';
import cognitoConfig from './infrastructure/config/cognito.config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [cognitoConfig] }),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: true,
      playground: true,
    }),
  ],
  providers: [
    { provide: AUTH_PROVIDER, useClass: CognitoAdapter },
    AuthService,
    AuthResolver,
    JwtStrategy,
  ],
})
export class AppModule {}
