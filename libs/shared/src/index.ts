// Module
export * from './shared.module';

// Auth - Strategies
export * from './auth/strategies/jwt.strategy';

// Auth - Guards
export * from './auth/guards/jwt-auth.guard';
export * from './auth/guards/roles.guard';
export * from './auth/guards/permissions.guard';

// Auth - Decorators
export * from './auth/decorators/roles.decorator';
export * from './auth/decorators/permissions.decorator';
export * from './auth/decorators/current-user.decorator';

// Auth - Interfaces
export * from './auth/interfaces/jwt-payload.interface';

// Enums
export * from './auth/enums/roles.enum';
export * from './common/enums';

// Auth - Constants
export * from './auth/constants/role-permissions';

// Auth - RBAC
export * from './auth/rbac/rbac.service';

// Auth - Editorial access and scoped authorization
export * from './auth/access/user-access.interface';
export * from './auth/access/authoritative-access.service';
export * from './auth/access/editorial-scope.interface';
export * from './auth/access/editorial-scope.registry';
export * from './auth/access/scope-arg.utils';
export * from './auth/access/editorial-operation.map';
export * from './auth/guards/editorial-scope.guard';

// Common
export * from './common/trusted-proxy';
export * from './common/scalars/date-only.scalar';
export * from './common/dto/pagination-meta';
export * from './common/dto/build-pagination-meta';
export * from './common/dto/args/search.args';
export * from './common/dto/args/pagination.args';
export * from './common/dto/args/paginated-search.args';

// Email
export * from './email/email.service';

// Events
export * from './events';

// Durable audit outbox
export * from './audit/audit.module';
export * from './audit/audit.service';
export * from './audit/audit.interceptor';
export * from './audit/audit-outbox.orm-entity';

// Redis
export * from './redis/redis-connection';

// Media
export * from './media/media.service';
export * from './media/media-asset.enums';
