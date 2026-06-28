import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './auth/strategies/jwt.strategy';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { PermissionsGuard } from './auth/guards/permissions.guard';
import { ValueExistsValidator } from './auth/validators/value-exists.validator';

@Module({})
export class SharedModule {
  /**
   * Registra el módulo con autenticación JWT (Cognito).
   * Requiere ConfigModule con AWS_REGION y COGNITO_USER_POOL_ID.
   */
  static forRoot(): DynamicModule {
    return {
      module: SharedModule,
      imports: [ConfigModule, PassportModule.register({ defaultStrategy: 'jwt' })],
      providers: [JwtStrategy, JwtAuthGuard, RolesGuard, PermissionsGuard, ValueExistsValidator],
      exports: [
        PassportModule,
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        PermissionsGuard,
        ValueExistsValidator,
      ],
      global: true,
    };
  }
}
