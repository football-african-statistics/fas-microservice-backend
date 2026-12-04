import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './auth/strategies/jwt.strategy';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { PermissionsGuard } from './auth/guards/permissions.guard';
import { RbacService } from './auth/rbac/rbac.service';
import { EmailService } from './email/email.service';
import { EventBusService } from './events/event-bus.service';
import { MediaService } from './media/media.service';
import { CommonModule } from './common/common.module';

@Module({})
export class SharedModule {
  static forRoot(): DynamicModule {
    return {
      module: SharedModule,
      imports: [ConfigModule, PassportModule.register({ defaultStrategy: 'jwt' }), CommonModule],
      providers: [JwtStrategy, JwtAuthGuard, RolesGuard, PermissionsGuard, RbacService, EmailService, EventBusService, MediaService],
      exports: [PassportModule, JwtStrategy, JwtAuthGuard, RolesGuard, PermissionsGuard, RbacService, EmailService, EventBusService, MediaService],
      global: true,
    };
  }
}
