import { DynamicModule, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditOutboxOrmEntity } from './audit-outbox.orm-entity';
import { AuditService } from './audit.service';
import { AuditInterceptor } from './audit.interceptor';

@Module({})
export class AuditModule {
  static forRoot(): DynamicModule {
    return {
      module: AuditModule,
      imports: [TypeOrmModule.forFeature([AuditOutboxOrmEntity])],
      providers: [AuditService, { provide: APP_INTERCEPTOR, useClass: AuditInterceptor }],
      exports: [AuditService, TypeOrmModule],
      global: true,
    };
  }
}
